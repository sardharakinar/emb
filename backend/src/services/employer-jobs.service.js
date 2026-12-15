const { Job, JobApplication, WebsiteSetting, EmployerProfile } = require('../models');
const { notifyMany } = require('./notify');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { JOB_STATUS, APPLICATION_STATUS } = require('../constants');
const { place } = require('./place.service');
const { checkPlaces, assertMasterSlugs } = require('./worker.service');
const { requireEmployerProfile } = require('./employer.service');
const { jobFingerprint } = require('../utils/fingerprint');

const DAY = 24 * 60 * 60 * 1000;
const DEFAULT_EXPIRY_DAYS = 30;
const KEY_FIELDS = ['title', 'category', 'city', 'area', 'address', 'salary.min', 'salary.max', 'salary.paymentType', 'description', 'contactNumber', 'whatsappNumber', 'jobType'];
const EDITABLE = [JOB_STATUS.DRAFT, JOB_STATUS.PENDING, JOB_STATUS.REJECTED, JOB_STATUS.APPROVED];
const SUBMITTABLE = [JOB_STATUS.DRAFT, JOB_STATUS.REJECTED];
const CLOSABLE = [JOB_STATUS.PENDING, JOB_STATUS.APPROVED];
const RENEWABLE = [JOB_STATUS.APPROVED, JOB_STATUS.EXPIRED, JOB_STATUS.CLOSED];
const LIVE = [JOB_STATUS.PENDING, JOB_STATUS.APPROVED];

async function jobSettings() {
  const settings = await WebsiteSetting.findOne({ key: 'main' }).select('jobExpiryDays autoApproveVerifiedEmployers').lean();
  return {
    expiryDays: (settings && settings.jobExpiryDays) || DEFAULT_EXPIRY_DAYS,
    autoApprove: settings ? settings.autoApproveVerifiedEmployers !== false : true,
  };
}

function effectiveStatus(job, now = new Date()) {
  if (job.status === JOB_STATUS.APPROVED && job.expiresAt && job.expiresAt <= now) return JOB_STATUS.EXPIRED;
  return job.status;
}

function computeExpiry(job, expiryDays, now = new Date()) {
  const byDays = new Date(now.getTime() + expiryDays * DAY);
  if (!job.deadline) return byDays;
  const endOfDeadline = new Date(new Date(job.deadline).getTime() + DAY);
  return endOfDeadline < byDays ? endOfDeadline : byDays;
}

function actions(status, job) {
  return {
    canEdit: EDITABLE.includes(status),
    canSubmit: SUBMITTABLE.includes(status),
    canClose: CLOSABLE.includes(status),
    canRenew: RENEWABLE.includes(status) && Boolean(job.approvedAt),
  };
}

function listDto(job, newApplications = 0) {
  const status = effectiveStatus(job);
  return {
    id: String(job._id),
    slug: job.slug,
    title: job.title,
    status,
    category: place(job.category),
    city: place(job.city),
    area: place(job.area),
    salary: job.salary,
    jobType: job.jobType,
    vacancies: job.vacancies,
    counts: { views: job.counts?.views || 0, applications: job.counts?.applications || 0, contacts: job.counts?.contacts || 0, newApplications },
    rejectionReason: status === JOB_STATUS.REJECTED ? job.rejectionReason || null : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    submittedAt: job.submittedAt || null,
    approvedAt: job.approvedAt || null,
    expiresAt: job.expiresAt || null,
    closedAt: job.closedAt || null,
    deadline: job.deadline || null,
    isFeatured: Boolean(job.isFeatured && (!job.featuredUntil || job.featuredUntil > new Date())),
    ...actions(status, job),
  };
}

function detailDto(job) {
  const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);
  return {
    ...listDto(job),
    category: place(job.category),
    categoryId: idOf(job.category),
    cityId: idOf(job.city),
    areaId: idOf(job.area),
    address: job.address || null,
    experience: job.experience,
    education: job.education || null,
    workFromHome: job.workFromHome,
    skills: job.skills,
    products: job.products,
    description: job.description,
    contactNumber: job.contactNumber,
    whatsappNumber: job.whatsappNumber || null,
  };
}

function populated(query) {
  return query.populate('category', 'slug name').populate('city', 'slug name').populate('area', 'slug name');
}

const EXPIRY_NOTICE_DAYS = 3;

async function notifyOwners(jobs, build) {
  if (!jobs.length) return;
  const employers = await EmployerProfile.find({ _id: { $in: [...new Set(jobs.map((j) => String(j.employer)))] } }).select('user').lean();
  const owner = new Map(employers.map((e) => [String(e._id), e.user]));
  await notifyMany(jobs.filter((j) => owner.has(String(j.employer))).map((j) => ({ user: owner.get(String(j.employer)), link: '/account/jobs', ...build(j) })));
}

async function expireJobs({ employer, now = new Date() } = {}) {
  const filter = { status: JOB_STATUS.APPROVED, expiresAt: { $lte: now } };
  if (employer) filter.employer = employer;
  const due = await Job.find(filter).select('_id title employer').lean();
  const expired = [];
  for (const job of due) {
    const result = await Job.updateOne({ _id: job._id, status: JOB_STATUS.APPROVED }, { $set: { status: JOB_STATUS.EXPIRED } });
    if (result.modifiedCount) expired.push(job);
  }
  await notifyOwners(expired, (j) => ({ type: 'job.expired', messageKey: 'notifications.jobExpired', params: { jobTitle: j.title } }));
  return expired.length;
}

async function warnExpiringJobs(now = new Date()) {
  const due = await Job.find({
    status: JOB_STATUS.APPROVED,
    expiresAt: { $gt: now, $lte: new Date(now.getTime() + EXPIRY_NOTICE_DAYS * DAY) },
    expiryNoticeAt: null,
  })
    .select('_id title employer expiresAt')
    .limit(500)
    .lean();
  const warned = [];
  for (const job of due) {
    const result = await Job.updateOne({ _id: job._id, expiryNoticeAt: null }, { $set: { expiryNoticeAt: now } });
    if (result.modifiedCount) warned.push(job);
  }
  await notifyOwners(warned, (j) => ({
    type: 'job.expiring',
    messageKey: 'notifications.jobExpiring',
    params: { jobTitle: j.title, days: Math.max(1, Math.ceil((j.expiresAt - now) / DAY)) },
  }));
  return warned.length;
}

async function loadOwnJob(employerId, jobId) {
  const job = await Job.findOne({ _id: jobId, employer: employerId });
  if (!job) throw AppError.notFound('Job');
  return job;
}

async function checkJobInput(input) {
  await checkPlaces({ city: input.city, area: input.area, categories: [input.category] });
  await Promise.all([
    assertMasterSlugs('skill', input.skills, 'skills'),
    assertMasterSlugs('product', input.products, 'products'),
    input.education ? assertMasterSlugs('education', [input.education], 'education') : null,
  ]);
}

function applyInput(job, input) {
  const fields = {
    title: input.title,
    category: input.category,
    city: input.city,
    area: input.area || undefined,
    address: input.address || undefined,
    salary: {
      min: input.salary.min ?? undefined,
      max: input.salary.max ?? undefined,
      paymentType: input.salary.paymentType,
      negotiable: input.salary.negotiable,
    },
    experience: {
      min: input.experience.min,
      max: input.experience.max ?? undefined,
      fresherAllowed: input.experience.fresherAllowed,
    },
    education: input.education || undefined,
    jobType: input.jobType,
    workFromHome: input.workFromHome,
    vacancies: input.vacancies,
    skills: input.skills,
    products: input.products,
    description: input.description,
    contactNumber: input.contactNumber,
    whatsappNumber: input.whatsappNumber || undefined,
    deadline: input.deadline || undefined,
  };
  for (const [key, value] of Object.entries(fields)) job.set(key, value);
}

function keySnapshot(job) {
  return KEY_FIELDS.map((path) => {
    const value = job.get(path);
    return value == null ? '' : String(value);
  }).join('|');
}

async function assertNotDuplicate(job) {
  const fingerprint = jobFingerprint(job);
  const duplicate = await Job.findOne({
    _id: { $ne: job._id },
    employer: job.employer,
    fingerprint,
    $or: [{ status: JOB_STATUS.PENDING }, { status: JOB_STATUS.APPROVED, expiresAt: { $gt: new Date() } }],
  })
    .select('_id title')
    .lean();
  if (duplicate) {
    throw new AppError(409, CODES.DUPLICATE_JOB, 'You already have the same job live or waiting for review. Edit or renew that one instead', {
      jobId: String(duplicate._id),
    });
  }
}

function canAutoApprove(employer, settings) {
  return settings.autoApprove && employer.verification && employer.verification.status === 'verified';
}

function publish(job, settings, now = new Date()) {
  job.status = JOB_STATUS.APPROVED;
  job.approvedAt = job.approvedAt || now;
  job.expiresAt = computeExpiry(job, settings.expiryDays, now);
  job.closedAt = undefined;
  job.rejectionReason = undefined;
  job.expiryNoticeAt = undefined;
}

async function detail(job) {
  const doc = await populated(Job.findById(job._id)).lean();
  return detailDto(doc);
}

async function listMyJobs(userId, { status, page, limit }) {
  const employer = await requireEmployerProfile(userId);
  await expireJobs({ employer: employer._id });

  const base = { employer: employer._id };
  const filter = { ...base };
  if (status === 'active') filter.status = { $in: LIVE };
  else if (status) filter.status = status;

  const [docs, total, grouped] = await Promise.all([
    populated(Job.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)).lean(),
    Job.countDocuments(filter),
    Job.aggregate([{ $match: { ...base, deletedAt: null } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const fresh = docs.length
    ? await JobApplication.aggregate([
        { $match: { job: { $in: docs.map((d) => d._id) }, status: APPLICATION_STATUS.APPLIED } },
        { $group: { _id: '$job', n: { $sum: 1 } } },
      ])
    : [];
  const freshById = new Map(fresh.map((f) => [String(f._id), f.n]));

  const counts = Object.fromEntries(Object.values(JOB_STATUS).map((s) => [s, 0]));
  for (const g of grouped) counts[g._id] = g.n;
  counts.active = counts[JOB_STATUS.PENDING] + counts[JOB_STATUS.APPROVED];
  counts.all = Object.values(JOB_STATUS).reduce((sum, s) => sum + counts[s], 0);

  return {
    items: docs.map((d) => listDto(d, freshById.get(String(d._id)) || 0)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts },
  };
}

async function getMyJob(userId, jobId) {
  const employer = await requireEmployerProfile(userId);
  await expireJobs({ employer: employer._id });
  const job = await populated(Job.findOne({ _id: jobId, employer: employer._id })).lean();
  if (!job) throw AppError.notFound('Job');
  return detailDto(job);
}

async function createJob(userId, input) {
  const employer = await requireEmployerProfile(userId);
  await checkJobInput(input);
  const job = new Job({ employer: employer._id, companyName: employer.companyName, status: JOB_STATUS.DRAFT });
  applyInput(job, input);
  await job.save();
  return detail(job);
}

async function updateJob(userId, jobId, input) {
  const employer = await requireEmployerProfile(userId);
  const job = await loadOwnJob(employer._id, jobId);
  const status = effectiveStatus(job);
  if (!EDITABLE.includes(status)) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'This job has ended. Renew it before making changes');
  }
  await checkJobInput(input);

  const before = keySnapshot(job);
  applyInput(job, input);
  const keyChanged = before !== keySnapshot(job);
  let sentForReview = false;

  if (LIVE.includes(job.status) && keyChanged) await assertNotDuplicate(job);

  if (job.status === JOB_STATUS.APPROVED && keyChanged) {
    const settings = await jobSettings();
    if (!canAutoApprove(employer, settings)) {
      job.status = JOB_STATUS.PENDING;
      job.submittedAt = new Date();
      sentForReview = true;
    }
  }
  if (job.status === JOB_STATUS.APPROVED && job.deadline) {
    const endOfDeadline = new Date(job.deadline.getTime() + DAY);
    if (!job.expiresAt || endOfDeadline < job.expiresAt) job.expiresAt = endOfDeadline;
  }

  await job.save();
  return { job: await detail(job), sentForReview };
}

async function submitJob(userId, jobId) {
  const employer = await requireEmployerProfile(userId);
  const job = await loadOwnJob(employer._id, jobId);
  if (!SUBMITTABLE.includes(job.status)) throw new AppError(409, CODES.NOT_ALLOWED, `A job that is ${effectiveStatus(job)} cannot be submitted`);
  await assertNotDuplicate(job);

  const settings = await jobSettings();
  const now = new Date();
  job.submittedAt = now;
  if (canAutoApprove(employer, settings)) {
    publish(job, settings, now);
  } else {
    job.status = JOB_STATUS.PENDING;
    job.rejectionReason = undefined;
  }
  await job.save();
  return detail(job);
}

async function closeJob(userId, jobId) {
  const employer = await requireEmployerProfile(userId);
  const job = await loadOwnJob(employer._id, jobId);
  const status = effectiveStatus(job);
  if (!CLOSABLE.includes(status)) throw new AppError(409, CODES.NOT_ALLOWED, `A job that is ${status} cannot be closed`);
  job.status = JOB_STATUS.CLOSED;
  job.closedAt = new Date();
  await job.save();
  return detail(job);
}

async function renewJob(userId, jobId) {
  const employer = await requireEmployerProfile(userId);
  const job = await loadOwnJob(employer._id, jobId);
  const status = effectiveStatus(job);
  if (!RENEWABLE.includes(status) || !job.approvedAt) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'Only jobs that were approved before can be renewed');
  }
  const now = new Date();
  if (job.deadline && new Date(job.deadline.getTime() + DAY) <= now) job.deadline = undefined;
  if (status !== JOB_STATUS.APPROVED) await assertNotDuplicate(job);
  const settings = await jobSettings();
  publish(job, settings, now);
  await job.save();
  return detail(job);
}

async function deleteJob(userId, jobId) {
  const employer = await requireEmployerProfile(userId);
  const job = await loadOwnJob(employer._id, jobId);
  await job.softDelete();
  return { id: String(job._id), deleted: true };
}

module.exports = {
  listMyJobs,
  getMyJob,
  createJob,
  updateJob,
  submitJob,
  closeJob,
  renewJob,
  deleteJob,
  expireJobs,
  warnExpiringJobs,
  effectiveStatus,
  computeExpiry,
  jobSettings,
  applyInput,
  checkJobInput,
  keySnapshot,
};
