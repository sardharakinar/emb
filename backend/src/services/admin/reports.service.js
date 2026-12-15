const { Report, Job, User, DesignerProfile, EmployerProfile, WorkerProfile } = require('../../models');
const AppError = require('../../utils/app-error');
const CODES = require('../../constants/error-codes');
const { JOB_STATUS, USER_STATUS, REPORT_STATUS } = require('../../constants');
const tokens = require('../token.service');
const { closeLiveJobs } = require('./users.service');
const { record } = require('./audit');
const { notify } = require('../notify');

const RESOLVED = ['actioned', 'dismissed'];

async function targetSummary(report) {
  if (report.targetType === 'job') {
    const job = await Job.findById(report.targetId).setOptions({ withDeleted: true }).select('title slug status companyName employer deletedAt').lean();
    if (!job) return { label: null, exists: false, ownerUserId: null };
    const employer = await EmployerProfile.findById(job.employer).select('user').lean();
    return { label: `${job.title} – ${job.companyName}`, slug: job.slug, status: job.status, exists: !job.deletedAt, ownerUserId: employer ? String(employer.user) : null };
  }
  if (report.targetType === 'designer') {
    const designer = await DesignerProfile.findById(report.targetId).populate('worker', 'fullName').select('user worker headline isListed').lean();
    if (!designer) return { label: null, exists: false, ownerUserId: null };
    return { label: designer.worker?.fullName || designer.headline || 'Designer', status: designer.isListed ? 'listed' : 'hidden', exists: true, ownerUserId: String(designer.user) };
  }
  const user = await User.findById(report.targetId).select('mobile role status').lean();
  if (!user) return { label: null, exists: false, ownerUserId: null };
  const profile = user.role === 'worker'
    ? await WorkerProfile.findOne({ user: user._id }).select('fullName').lean()
    : await EmployerProfile.findOne({ user: user._id }).select('companyName').lean();
  return { label: profile?.fullName || profile?.companyName || user.mobile, status: user.status, exists: true, ownerUserId: String(user._id) };
}

async function reportDto(report) {
  return {
    id: String(report._id),
    targetType: report.targetType,
    targetId: String(report.targetId),
    target: await targetSummary(report),
    reason: report.reason,
    details: report.details || null,
    status: report.status,
    action: report.action || null,
    reporter: report.reporter && report.reporter._id ? { id: String(report.reporter._id), mobile: report.reporter.mobile, role: report.reporter.role } : null,
    handledBy: report.handledBy && report.handledBy._id ? { id: String(report.handledBy._id), name: report.handledBy.name } : null,
    resolvedAt: report.resolvedAt || null,
    createdAt: report.createdAt,
  };
}

async function listReports({ status, targetType, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (targetType) filter.targetType = targetType;
  const [docs, total, grouped] = await Promise.all([
    Report.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('reporter', 'mobile role').populate('handledBy', 'name').lean(),
    Report.countDocuments(filter),
    Report.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(REPORT_STATUS.map((s) => [s, 0]));
  for (const g of grouped) counts[g._id] = g.n;
  return { items: await Promise.all(docs.map(reportDto)), meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts } };
}

async function getReport(id) {
  const report = await Report.findById(id).populate('reporter', 'mobile role').populate('handledBy', 'name').lean();
  if (!report) throw AppError.notFound('Report');
  const others = await Report.countDocuments({ targetType: report.targetType, targetId: report.targetId, _id: { $ne: report._id } });
  return { ...(await reportDto(report)), otherReportsOnTarget: others };
}

async function removeContent(report) {
  if (report.targetType === 'job') {
    const result = await Job.updateOne(
      { _id: report.targetId, status: { $in: [JOB_STATUS.APPROVED, JOB_STATUS.PENDING] } },
      { $set: { status: JOB_STATUS.REJECTED, rejectionReason: 'Removed after a report from users' } },
    );
    return result.modifiedCount ? 'job rejected' : null;
  }
  if (report.targetType === 'designer') {
    const result = await DesignerProfile.updateOne({ _id: report.targetId }, { $set: { isListed: false } });
    return result.modifiedCount ? 'designer hidden' : null;
  }
  throw new AppError(409, CODES.NOT_ALLOWED, 'A user report has no content to remove. Block the user instead');
}

async function blockOwner(summary) {
  if (!summary.ownerUserId) throw new AppError(409, CODES.NOT_ALLOWED, 'No account found for this report');
  const user = await User.findById(summary.ownerUserId);
  if (!user) throw new AppError(409, CODES.NOT_ALLOWED, 'No account found for this report');
  if (user.status === USER_STATUS.BLOCKED) return null;
  user.status = USER_STATUS.BLOCKED;
  await user.save();
  await tokens.revokeAllForSubject('user', user._id, 'blocked');
  const jobsClosed = await closeLiveJobs(user._id);
  return `user blocked${jobsClosed ? `, ${jobsClosed} job(s) closed` : ''}`;
}

async function actOnReport(actor, id, { status, action, removeContent: remove, blockUser }) {
  const report = await Report.findById(id);
  if (!report) throw AppError.notFound('Report');
  const before = { status: report.status, action: report.action };
  const summary = await targetSummary(report);
  const done = [];
  if (remove) {
    const result = await removeContent(report);
    if (result) done.push(result);
  }
  if (blockUser) {
    const result = await blockOwner(summary);
    if (result) done.push(result);
  }
  report.status = status;
  report.action = [action, ...done].filter(Boolean).join('; ') || report.action;
  report.handledBy = actor.id;
  report.resolvedAt = RESOLVED.includes(status) ? new Date() : undefined;
  await report.save();
  if (RESOLVED.includes(status) && !RESOLVED.includes(before.status)) {
    await notify({
      user: report.reporter,
      type: 'report.resolved',
      messageKey: 'notifications.reportResolved',
      params: { targetType: report.targetType, outcome: status },
    });
  }
  await record(actor, { action: 'report.update', entity: 'Report', entityId: report._id, before, after: { status, action: report.action, steps: done } });
  return getReport(id);
}

module.exports = { listReports, getReport, actOnReport };
