const { Report, Job, User, DesignerProfile, EmployerProfile, WorkerProfile } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { JOB_STATUS } = require('../constants');

const REPORTABLE_JOB = [JOB_STATUS.APPROVED, JOB_STATUS.EXPIRED, JOB_STATUS.CLOSED];

async function resolveTarget(targetType, targetId) {
  if (targetType === 'job') {
    const job = await Job.findOne({ _id: targetId, status: { $in: REPORTABLE_JOB } }).select('employer').lean();
    if (!job) throw AppError.notFound('Job');
    const employer = await EmployerProfile.findById(job.employer).select('user').lean();
    return { id: job._id, owner: employer ? String(employer.user) : null };
  }
  if (targetType === 'designer') {
    const designer = await DesignerProfile.findOne({ _id: targetId, isListed: true }).select('user').lean();
    if (!designer) throw AppError.notFound('Designer');
    return { id: designer._id, owner: String(designer.user) };
  }
  const profile = (await WorkerProfile.findById(targetId).select('user').lean()) || (await EmployerProfile.findById(targetId).select('user').lean());
  const userId = profile ? profile.user : targetId;
  const user = await User.findById(userId).select('_id').lean();
  if (!user) throw AppError.notFound('User');
  return { id: user._id, owner: String(user._id) };
}

async function createReport(userId, { targetType, targetId, reason, details }) {
  const target = await resolveTarget(targetType, targetId);
  if (target.owner === String(userId)) throw new AppError(409, CODES.NOT_ALLOWED, 'You cannot report your own account or listing');
  try {
    const report = await Report.create({ reporter: userId, targetType, targetId: target.id, reason, details });
    return { id: String(report._id), targetType, targetId: String(target.id), reason, status: report.status, createdAt: report.createdAt };
  } catch (err) {
    if (err && err.code === 11000) throw new AppError(409, CODES.ALREADY_REPORTED, 'You have already reported this. Our team will review it');
    throw err;
  }
}

module.exports = { createReport };
