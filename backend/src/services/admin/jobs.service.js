const { Job, EmployerProfile, JobApplication } = require('../../models');
const { notify } = require('../notify');
const AppError = require('../../utils/app-error');
const CODES = require('../../constants/error-codes');
const { JOB_STATUS } = require('../../constants');
const { escapeRegex } = require('../../utils/regex');
const { place } = require('../place.service');
const employerJobs = require('../employer-jobs.service');
const { record, pick } = require('./audit');

const DAY = 24 * 60 * 60 * 1000;
const AUDIT_FIELDS = ['status', 'title', 'category', 'city', 'area', 'salary', 'description', 'contactNumber', 'whatsappNumber', 'jobType', 'expiresAt', 'isFeatured', 'featuredUntil', 'rejectionReason'];

function populated(query) {
  return query
    .populate('category', 'slug name')
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate({ path: 'employer', select: 'companyName user verification.status', populate: { path: 'user', select: 'mobile status' } });
}

function employerDto(employer) {
  if (!employer || !employer._id) return null;
  return {
    id: String(employer._id),
    companyName: employer.companyName,
    verified: employer.verification?.status === 'verified',
    userId: employer.user && employer.user._id ? String(employer.user._id) : null,
    mobile: employer.user?.mobile || null,
    userStatus: employer.user?.status || null,
  };
}

function rowDto(job) {
  const status = employerJobs.effectiveStatus(job);
  return {
    id: String(job._id),
    slug: job.slug,
    title: job.title,
    companyName: job.companyName,
    status,
    category: place(job.category),
    city: place(job.city),
    area: place(job.area),
    salary: job.salary,
    jobType: job.jobType,
    employer: employerDto(job.employer),
    counts: { views: job.counts?.views || 0, applications: job.counts?.applications || 0, contacts: job.counts?.contacts || 0 },
    isFeatured: Boolean(job.isFeatured && (!job.featuredUntil || job.featuredUntil > new Date())),
    featuredUntil: job.featuredUntil || null,
    rejectionReason: job.rejectionReason || null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    submittedAt: job.submittedAt || null,
    approvedAt: job.approvedAt || null,
    expiresAt: job.expiresAt || null,
    closedAt: job.closedAt || null,
  };
}

function detailDto(job, applications) {
  const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);
  return {
    ...rowDto(job),
    categoryId: idOf(job.category),
    cityId: idOf(job.city),
    areaId: idOf(job.area),
    address: job.address || null,
    experience: job.experience,
    education: job.education || null,
    workFromHome: job.workFromHome,
    vacancies: job.vacancies,
    skills: job.skills,
    products: job.products,
    description: job.description,
    contactNumber: job.contactNumber,
    whatsappNumber: job.whatsappNumber || null,
    deadline: job.deadline || null,
    applications,
  };
}

async function listJobs({ q, status, city, category, employer, featured, sort, page, limit }) {
  const now = new Date();
  const filter = {};
  const and = [];
  if (status === JOB_STATUS.EXPIRED) and.push({ $or: [{ status: JOB_STATUS.EXPIRED }, { status: JOB_STATUS.APPROVED, expiresAt: { $lte: now } }] });
  else if (status === JOB_STATUS.APPROVED) Object.assign(filter, { status: JOB_STATUS.APPROVED, expiresAt: { $gt: now } });
  else if (status) filter.status = status;
  if (city) filter.city = city;
  if (category) filter.category = category;
  if (employer) filter.employer = employer;
  if (featured !== undefined) {
    if (featured) and.push({ isFeatured: true, $or: [{ featuredUntil: null }, { featuredUntil: { $gt: now } }] });
    else and.push({ $or: [{ isFeatured: false }, { featuredUntil: { $lte: now } }] });
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    and.push({ $or: [{ title: pattern }, { companyName: pattern }, { slug: pattern }] });
  }
  if (and.length) filter.$and = and;

  const order = sort === 'oldest' ? 1 : -1;
  const sortBy = status === JOB_STATUS.PENDING ? { submittedAt: order, _id: order } : { createdAt: order, _id: order };
  const [docs, total] = await Promise.all([
    populated(Job.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit)).lean(),
    Job.countDocuments(filter),
  ]);
  return { items: docs.map(rowDto), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function getJob(id) {
  const job = await populated(Job.findById(id)).lean();
  if (!job) throw AppError.notFound('Job');
  const applications = await JobApplication.countDocuments({ job: job._id });
  return detailDto(job, applications);
}

async function loadJob(id) {
  const job = await Job.findById(id);
  if (!job) throw AppError.notFound('Job');
  return job;
}

async function notifyEmployer(job, type, messageKey, params) {
  const employer = await EmployerProfile.findById(job.employer).select('user').lean();
  if (!employer) return;
  await notify({ user: employer.user, type, messageKey, params: { jobTitle: job.title, ...params }, link: '/account/jobs' });
}

async function approveJob(actor, id) {
  const job = await loadJob(id);
  if (![JOB_STATUS.PENDING, JOB_STATUS.REJECTED].includes(job.status)) {
    throw new AppError(409, CODES.NOT_ALLOWED, `A job that is ${employerJobs.effectiveStatus(job)} cannot be approved`);
  }
  const before = pick(job, AUDIT_FIELDS);
  const settings = await employerJobs.jobSettings();
  const now = new Date();
  job.status = JOB_STATUS.APPROVED;
  job.approvedAt = job.approvedAt || now;
  job.approvedBy = actor.id;
  job.expiresAt = employerJobs.computeExpiry(job, settings.expiryDays, now);
  job.rejectionReason = undefined;
  job.closedAt = undefined;
  await job.save();
  await notifyEmployer(job, 'job.approved', 'notifications.jobApproved', {});
  await record(actor, { action: 'job.approve', entity: 'Job', entityId: job._id, before, after: pick(job, AUDIT_FIELDS) });
  return getJob(id);
}

async function rejectJob(actor, id, { reason }) {
  const job = await loadJob(id);
  const status = employerJobs.effectiveStatus(job);
  if (![JOB_STATUS.PENDING, JOB_STATUS.APPROVED].includes(status)) {
    throw new AppError(409, CODES.NOT_ALLOWED, `A job that is ${status} cannot be rejected`);
  }
  const before = pick(job, AUDIT_FIELDS);
  job.status = JOB_STATUS.REJECTED;
  job.rejectionReason = reason;
  await job.save();
  await notifyEmployer(job, 'job.rejected', 'notifications.jobRejected', { reason });
  await record(actor, { action: 'job.reject', entity: 'Job', entityId: job._id, before, after: pick(job, AUDIT_FIELDS) });
  return getJob(id);
}

async function featureJob(actor, id, { featured, days }) {
  const job = await loadJob(id);
  if (featured && employerJobs.effectiveStatus(job) !== JOB_STATUS.APPROVED) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'Only live jobs can be featured');
  }
  const before = pick(job, AUDIT_FIELDS);
  job.isFeatured = featured;
  job.featuredUntil = featured ? new Date(Date.now() + days * DAY) : undefined;
  await job.save();
  await record(actor, { action: featured ? 'job.feature' : 'job.unfeature', entity: 'Job', entityId: job._id, before, after: pick(job, AUDIT_FIELDS) });
  return getJob(id);
}

async function closeJob(actor, id) {
  const job = await loadJob(id);
  const status = employerJobs.effectiveStatus(job);
  if (![JOB_STATUS.PENDING, JOB_STATUS.APPROVED].includes(status)) {
    throw new AppError(409, CODES.NOT_ALLOWED, `A job that is ${status} cannot be closed`);
  }
  const before = pick(job, AUDIT_FIELDS);
  job.status = JOB_STATUS.CLOSED;
  job.closedAt = new Date();
  await job.save();
  await record(actor, { action: 'job.close', entity: 'Job', entityId: job._id, before, after: pick(job, AUDIT_FIELDS) });
  return getJob(id);
}

async function updateJob(actor, id, input) {
  const job = await loadJob(id);
  await employerJobs.checkJobInput(input);
  const before = pick(job, AUDIT_FIELDS);
  employerJobs.applyInput(job, input);
  if (job.status === JOB_STATUS.APPROVED && job.deadline) {
    const endOfDeadline = new Date(job.deadline.getTime() + DAY);
    if (!job.expiresAt || endOfDeadline < job.expiresAt) job.expiresAt = endOfDeadline;
  }
  await job.save();
  await record(actor, { action: 'job.edit', entity: 'Job', entityId: job._id, before, after: pick(job, AUDIT_FIELDS) });
  return getJob(id);
}

async function deleteJob(actor, id) {
  const job = await loadJob(id);
  const before = pick(job, AUDIT_FIELDS);
  await job.softDelete();
  await record(actor, { action: 'job.delete', entity: 'Job', entityId: job._id, before });
  return { id: String(job._id), deleted: true };
}

module.exports = { listJobs, getJob, approveJob, rejectJob, featureJob, closeJob, updateJob, deleteJob };
