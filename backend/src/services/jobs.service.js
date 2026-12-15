const { Job, JobCategory, EmployerProfile, ContactLog, User, Location } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { JOB_STATUS, USER_STATUS } = require('../constants');
const { place, resolvePlaces, resolvedMeta } = require('./place.service');
const { escapeRegex } = require('../utils/regex');

const PUBLIC_STATUSES = [JOB_STATUS.APPROVED, JOB_STATUS.EXPIRED, JOB_STATUS.CLOSED];
const CARD_FIELDS = 'title slug companyName employer city area category salary experience jobType workFromHome vacancies isFeatured featuredUntil approvedAt createdAt deadline expiresAt status';
const DAILY_CONTACT_LIMIT = 60;
const DAY = 24 * 60 * 60 * 1000;

function openFilter(now = new Date()) {
  return { status: JOB_STATUS.APPROVED, expiresAt: { $gt: now } };
}

function isFeaturedNow(job, now = new Date()) {
  return Boolean(job.isFeatured && (!job.featuredUntil || job.featuredUntil > now));
}

function isOpen(job, now = new Date()) {
  return job.status === JOB_STATUS.APPROVED && Boolean(job.expiresAt) && job.expiresAt > now;
}

function toCard(job) {
  return {
    id: String(job._id),
    slug: job.slug,
    title: job.title,
    companyName: job.companyName,
    verifiedEmployer: Boolean(job.employer && job.employer.verification && job.employer.verification.status === 'verified'),
    category: place(job.category),
    city: place(job.city),
    area: place(job.area),
    salary: job.salary,
    experience: job.experience,
    jobType: job.jobType,
    workFromHome: job.workFromHome,
    vacancies: job.vacancies,
    isFeatured: isFeaturedNow(job),
    isOpen: isOpen(job),
    postedAt: job.approvedAt || job.createdAt,
    deadline: job.deadline || null,
  };
}

function populateCard(query) {
  return query
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate('category', 'slug name')
    .populate('employer', 'verification.status');
}

const EARTH_RADIUS_KM = 6378.1;

async function nearbyAreas(area, radiusKm) {
  if (!area.point || !area.point.coordinates) return { radiusKm, available: false, areas: [] };
  const docs = await Location.find({
    type: 'area',
    isActive: true,
    point: { $geoWithin: { $centerSphere: [area.point.coordinates, radiusKm / EARTH_RADIUS_KM] } },
  })
    .select('slug name')
    .sort({ sortOrder: 1 })
    .lean();
  const areas = docs.some((d) => String(d._id) === String(area._id)) ? docs : [area, ...docs];
  return { radiusKm, available: true, areas: areas.map(place) };
}

async function searchJobs(query) {
  const now = new Date();
  const resolved = await resolvePlaces({ city: query.city, area: query.area, categories: query.category });
  const meta = { page: query.page, limit: query.limit, total: 0, totalPages: 0, filters: resolvedMeta(resolved) };
  if (resolved.missing) return { items: [], meta };

  const filter = openFilter(now);
  const and = [];
  if (resolved.city) filter.city = resolved.city._id;
  if (resolved.area) filter.area = resolved.area._id;
  if (resolved.area && query.radiusKm) {
    meta.nearby = await nearbyAreas(resolved.area, query.radiusKm);
    if (meta.nearby.areas.length) filter.area = { $in: meta.nearby.areas.map((a) => a.id) };
  }
  if (resolved.categories.length) filter.category = { $in: resolved.categories.map((c) => c._id) };
  if (query.jobType) filter.jobType = { $in: query.jobType };
  if (query.product) filter.products = query.product;
  if (query.employer) filter.employer = query.employer;
  if (query.workFromHome) filter.workFromHome = true;
  if (query.experience === 'fresher') filter['experience.fresherAllowed'] = true;
  if (query.experience === 'experienced') filter['experience.min'] = { $gte: 1 };
  if (query.minSalary) {
    filter['salary.paymentType'] = 'monthly';
    and.push({ $or: [{ 'salary.max': { $gte: query.minSalary } }, { 'salary.max': null, 'salary.min': { $gte: query.minSalary } }] });
  }
  if (query.featured) {
    filter.isFeatured = true;
    and.push({ $or: [{ featuredUntil: null }, { featuredUntil: { $gt: now } }] });
  }
  if (query.verified) {
    const ids = await EmployerProfile.find({ 'verification.status': 'verified' }).distinct('_id');
    filter.employer = query.employer ? (ids.some((id) => String(id) === query.employer) ? query.employer : null) : { $in: ids };
  }
  if (query.q) {
    and.push({ $or: [{ title: new RegExp(escapeRegex(query.q), 'i') }, { companyName: new RegExp(escapeRegex(query.q), 'i') }, { skills: query.q.toLowerCase() }] });
  }
  if (and.length) filter.$and = and;

  const sort = query.sort === 'salary' ? { 'salary.max': -1, 'salary.min': -1, approvedAt: -1, _id: -1 } : { approvedAt: -1, _id: -1 };
  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    populateCard(Job.find(filter).select(CARD_FIELDS).sort(sort).skip(skip).limit(query.limit)).lean(),
    Job.countDocuments(filter),
  ]);

  meta.total = total;
  meta.totalPages = Math.ceil(total / query.limit);
  return { items: docs.map(toCard), meta };
}

async function similarJobs(job) {
  const base = { ...openFilter(), _id: { $ne: job._id } };
  const pick = (filter) => populateCard(Job.find(filter).select(CARD_FIELDS).sort({ approvedAt: -1 }).limit(3)).lean();
  let docs = job.area ? await pick({ ...base, area: job.area._id }) : [];
  if (docs.length < 3) {
    const more = await pick({ ...base, city: job.city._id, category: job.category._id, _id: { $nin: [job._id, ...docs.map((d) => d._id)] } });
    docs = docs.concat(more).slice(0, 3);
  }
  return { basis: job.area && docs.length ? 'area' : 'city', items: docs.map(toCard) };
}

async function getJobBySlug(slug) {
  const job = await Job.findOne({ slug, status: { $in: PUBLIC_STATUSES } })
    .select(`${CARD_FIELDS} address education skills products description whatsappNumber counts.views`)
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate('category', 'slug name')
    .populate({ path: 'employer', select: 'companyName city area machineCount products about verification.status', populate: [{ path: 'city', select: 'slug name' }, { path: 'area', select: 'slug name' }] })
    .lean();
  if (!job) throw AppError.notFound('Job');

  Job.updateOne({ _id: job._id }, { $inc: { 'counts.views': 1 } }, { timestamps: false }).catch(() => {});

  const employer = job.employer;
  const openJobs = employer ? await Job.countDocuments({ ...openFilter(), employer: employer._id }) : 0;

  return {
    ...toCard(job),
    address: job.address || null,
    education: job.education || null,
    skills: job.skills,
    products: job.products,
    description: job.description,
    hasWhatsapp: Boolean(job.whatsappNumber),
    status: job.status,
    employer: employer
      ? {
          id: String(employer._id),
          companyName: employer.companyName,
          verified: employer.verification && employer.verification.status === 'verified',
          city: place(employer.city),
          area: place(employer.area),
          machineCount: employer.machineCount ?? null,
          products: employer.products || [],
          about: employer.about || null,
          openJobs,
        }
      : null,
    similar: await similarJobs(job),
  };
}

async function contactForJob({ jobId, channel, user }) {
  const job = await Job.findById(jobId).select('status expiresAt contactNumber whatsappNumber employer').populate('employer', 'user').lean();
  if (!job || !PUBLIC_STATUSES.includes(job.status)) throw AppError.notFound('Job');
  if (!isOpen(job)) throw new AppError(410, CODES.JOB_CLOSED, 'This job is no longer open');

  await logContact({ from: user.id, toUser: job.employer && job.employer.user, job: job._id, channel });
  return { phone: job.contactNumber, whatsapp: job.whatsappNumber || job.contactNumber };
}

async function logContact({ from, toUser, job, channel }) {
  const since = new Date(Date.now() - DAY);
  const recent = await ContactLog.countDocuments({ from, createdAt: { $gte: since } });
  if (recent >= DAILY_CONTACT_LIMIT) {
    throw new AppError(429, CODES.CONTACT_LIMIT, 'You have reached today’s contact limit. Please try again tomorrow.');
  }
  if (!toUser) return;
  const dedupe = { from, toUser, channel, createdAt: { $gte: since } };
  if (job) dedupe.job = job;
  if (await ContactLog.exists(dedupe)) return;
  await ContactLog.create({ from, toUser, job, channel });
  if (job) await Job.updateOne({ _id: job }, { $inc: { 'counts.contacts': 1 } }, { timestamps: false });
}

async function refreshCategoryJobCounts() {
  const counts = await Job.aggregate([{ $match: openFilter() }, { $group: { _id: '$category', n: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  const categories = await JobCategory.find().select('_id').lean();
  await Promise.all(categories.map((c) => JobCategory.updateOne({ _id: c._id }, { $set: { jobCount: byId.get(String(c._id)) || 0 } })));
  return counts.length;
}

async function blockedUserIds() {
  return User.find({ status: USER_STATUS.BLOCKED }).distinct('_id');
}

module.exports = { searchJobs, getJobBySlug, contactForJob, logContact, refreshCategoryJobCounts, blockedUserIds, openFilter, toCard, isOpen, populateCard, CARD_FIELDS, PUBLIC_STATUSES };
