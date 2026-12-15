const { Job, JobApplication, SavedJob, EmployerProfile } = require('../models');
const { notify } = require('./notify');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { APPLICATION_STATUS } = require('../constants');
const jobs = require('./jobs.service');
const worker = require('./worker.service');

const DAILY_APPLY_LIMIT = 30;
const SAVED_LIMIT = 200;
const DAY = 24 * 60 * 60 * 1000;
const WITHDRAWABLE = [APPLICATION_STATUS.APPLIED, APPLICATION_STATUS.VIEWED, APPLICATION_STATUS.SHORTLISTED];

function applicationDto(app) {
  return {
    id: String(app._id),
    status: app.status,
    coverNote: app.coverNote || null,
    appliedAt: app.createdAt,
    updatedAt: app.updatedAt,
    history: (app.statusHistory || []).map((h) => ({ status: h.status, at: h.at })),
    canWithdraw: WITHDRAWABLE.includes(app.status),
    job: app.job && app.job.slug && jobs.PUBLIC_STATUSES.includes(app.job.status) ? jobs.toCard(app.job) : null,
  };
}

async function loadPublicJob(jobId) {
  const job = await Job.findOne({ _id: jobId, status: { $in: jobs.PUBLIC_STATUSES } }).select('title status expiresAt employer').lean();
  if (!job) throw AppError.notFound('Job');
  return job;
}

async function apply(userId, jobId, { coverNote }) {
  const profile = await worker.requireWorkerProfile(userId);
  const job = await loadPublicJob(jobId);
  if (!jobs.isOpen(job)) throw new AppError(410, CODES.JOB_CLOSED, 'This job is no longer taking applications');

  const existing = await JobApplication.findOne({ job: job._id, worker: profile._id });
  if (existing && existing.status !== APPLICATION_STATUS.WITHDRAWN) {
    throw new AppError(409, CODES.ALREADY_APPLIED, 'You have already applied to this job', { applicationId: String(existing._id) });
  }

  const recent = await JobApplication.countDocuments({ worker: profile._id, updatedAt: { $gte: new Date(Date.now() - DAY) } });
  if (recent >= DAILY_APPLY_LIMIT) throw new AppError(429, CODES.APPLY_LIMIT, 'You have reached today’s application limit. Please try again tomorrow');

  let application;
  if (existing) {
    existing.status = APPLICATION_STATUS.APPLIED;
    existing.coverNote = coverNote || undefined;
    existing.statusHistory.push({ status: APPLICATION_STATUS.APPLIED, by: userId });
    application = await existing.save();
  } else {
    try {
      application = await JobApplication.create({
        job: job._id,
        worker: profile._id,
        employer: job.employer,
        coverNote: coverNote || undefined,
        statusHistory: [{ status: APPLICATION_STATUS.APPLIED, by: userId }],
      });
    } catch (err) {
      if (err && err.code === 11000) throw new AppError(409, CODES.ALREADY_APPLIED, 'You have already applied to this job');
      throw err;
    }
    await Job.updateOne({ _id: job._id }, { $inc: { 'counts.applications': 1 } }, { timestamps: false });
  }

  const employer = await EmployerProfile.findById(job.employer).select('user').lean();
  if (employer) {
    await notify({
      user: employer.user,
      type: 'application.new',
      messageKey: 'notifications.newApplication',
      params: { jobTitle: job.title, workerName: profile.fullName },
      link: `/account/jobs/${job._id}/applications`,
    });
  }

  return { id: String(application._id), status: application.status, appliedAt: application.createdAt };
}

async function listApplications(userId, { status, page, limit }) {
  const profile = await worker.requireWorkerProfile(userId);
  const filter = { worker: profile._id };
  if (status) filter.status = status;
  const [docs, total] = await Promise.all([
    JobApplication.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: 'job', select: jobs.CARD_FIELDS, populate: [{ path: 'city', select: 'slug name' }, { path: 'area', select: 'slug name' }, { path: 'category', select: 'slug name' }, { path: 'employer', select: 'verification.status' }] })
      .lean(),
    JobApplication.countDocuments(filter),
  ]);
  return { items: docs.map(applicationDto), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function withdraw(userId, applicationId) {
  const profile = await worker.requireWorkerProfile(userId);
  const application = await JobApplication.findOne({ _id: applicationId, worker: profile._id });
  if (!application) throw AppError.notFound('Application');
  if (!WITHDRAWABLE.includes(application.status)) {
    throw new AppError(409, CODES.NOT_ALLOWED, `An application that is ${application.status} cannot be withdrawn`);
  }
  application.status = APPLICATION_STATUS.WITHDRAWN;
  application.statusHistory.push({ status: APPLICATION_STATUS.WITHDRAWN, by: userId });
  await application.save();
  return { id: String(application._id), status: application.status };
}

async function saveJob(userId, jobId) {
  await loadPublicJob(jobId);
  const count = await SavedJob.countDocuments({ user: userId });
  const already = await SavedJob.exists({ user: userId, job: jobId });
  if (!already && count >= SAVED_LIMIT) throw new AppError(409, CODES.LIMIT_REACHED, `You can save up to ${SAVED_LIMIT} jobs`);
  await SavedJob.updateOne({ user: userId, job: jobId }, { $setOnInsert: { user: userId, job: jobId } }, { upsert: true });
  return { jobId, saved: true };
}

async function unsaveJob(userId, jobId) {
  await SavedJob.deleteOne({ user: userId, job: jobId });
  return { jobId, saved: false };
}

async function listSaved(userId, { page, limit }) {
  const filter = { user: userId };
  const [docs, total] = await Promise.all([
    SavedJob.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: 'job', select: jobs.CARD_FIELDS, populate: [{ path: 'city', select: 'slug name' }, { path: 'area', select: 'slug name' }, { path: 'category', select: 'slug name' }, { path: 'employer', select: 'verification.status' }] })
      .lean(),
    SavedJob.countDocuments(filter),
  ]);
  const items = docs.map((s) => ({
    jobId: String(s.job ? s.job._id : ''),
    savedAt: s.createdAt,
    job: s.job && jobs.PUBLIC_STATUSES.includes(s.job.status) ? jobs.toCard(s.job) : null,
  }));
  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function jobState(userId, jobId) {
  const [profile, saved] = await Promise.all([
    worker.requireWorkerProfile(userId).catch(() => null),
    SavedJob.exists({ user: userId, job: jobId }),
  ]);
  const application = profile ? await JobApplication.findOne({ job: jobId, worker: profile._id }).select('status createdAt').lean() : null;
  return {
    hasProfile: Boolean(profile),
    saved: Boolean(saved),
    application: application ? { id: String(application._id), status: application.status, appliedAt: application.createdAt } : null,
  };
}

module.exports = { apply, listApplications, withdraw, saveJob, unsaveJob, listSaved, jobState };
