const { JobAlert, Job, Location, JobCategory, Notification, User } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { JOB_STATUS, JOB_ALERT_LIMIT, JOB_ALERT_DAILY_CAP } = require('../constants');
const { place } = require('./place.service');
const { notifyMany } = require('./notify');

const DAY = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 3;
const BATCH = 200;

function populateAlert(query) {
  return query.populate('category', 'slug name').populate('city', 'slug name').populate('area', 'slug name');
}

function alertDto(a) {
  return {
    id: String(a._id),
    category: place(a.category),
    city: place(a.city),
    area: place(a.area),
    jobType: a.jobType || null,
    isActive: a.isActive,
    lastNotifiedAt: a.lastNotifiedAt || null,
    createdAt: a.createdAt,
  };
}

async function resolveAlertInput({ category, city, area, jobType }) {
  const doc = { category: undefined, city: undefined, area: undefined, jobType: jobType || undefined };
  const problems = [];
  if (category) {
    const found = await JobCategory.findOne({ slug: category, isActive: true }).select('_id').lean();
    if (found) doc.category = found._id;
    else problems.push({ source: 'body', field: 'category', message: 'Unknown category' });
  }
  if (city) {
    const found = await Location.findOne({ type: 'city', slug: city, isActive: true }).select('_id').lean();
    if (found) doc.city = found._id;
    else problems.push({ source: 'body', field: 'city', message: 'Unknown city' });
  }
  if (area && doc.city) {
    const found = await Location.findOne({ type: 'area', slug: area, parent: doc.city, isActive: true }).select('_id').lean();
    if (found) doc.area = found._id;
    else problems.push({ source: 'body', field: 'area', message: 'Unknown area for this city' });
  }
  if (problems.length) throw AppError.validation(problems);
  return doc;
}

async function listAlerts(userId) {
  const docs = await populateAlert(JobAlert.find({ user: userId }).sort({ createdAt: -1 })).lean();
  return { items: docs.map(alertDto), meta: { limit: JOB_ALERT_LIMIT } };
}

async function createAlert(userId, input) {
  const doc = await resolveAlertInput(input);
  const existing = await JobAlert.find({ user: userId }).select('category city area jobType').lean();
  if (existing.length >= JOB_ALERT_LIMIT) {
    throw new AppError(409, CODES.LIMIT_REACHED, `You can keep up to ${JOB_ALERT_LIMIT} job alerts. Delete one to add another`, { limit: JOB_ALERT_LIMIT });
  }
  const same = (a, b) => String(a || '') === String(b || '');
  if (existing.some((e) => same(e.category, doc.category) && same(e.city, doc.city) && same(e.area, doc.area) && same(e.jobType, doc.jobType))) {
    throw AppError.conflict('You already have this job alert');
  }
  const alert = await JobAlert.create({ user: userId, ...doc });
  return alertDto(await populateAlert(JobAlert.findById(alert._id)).lean());
}

async function updateAlert(userId, id, { isActive }) {
  const alert = await JobAlert.findOneAndUpdate({ _id: id, user: userId }, { $set: { isActive } }, { new: true });
  if (!alert) throw AppError.notFound('Job alert');
  return alertDto(await populateAlert(JobAlert.findById(alert._id)).lean());
}

async function deleteAlert(userId, id) {
  const result = await JobAlert.deleteOne({ _id: id, user: userId });
  if (!result.deletedCount) throw AppError.notFound('Job alert');
  return { id, deleted: true };
}

function matchFilter(job) {
  const any = (field, value) => ({ $or: [{ [field]: null }, { [field]: value || null }] });
  return {
    isActive: true,
    createdAt: { $lte: job.approvedAt },
    $and: [any('category', job.category), any('city', job.city), any('area', job.area), any('jobType', job.jobType)],
  };
}

async function sendJobAlerts(now = new Date()) {
  const jobs = await Job.find({
    status: JOB_STATUS.APPROVED,
    expiresAt: { $gt: now },
    alertsSentAt: null,
    approvedAt: { $gte: new Date(now.getTime() - LOOKBACK_DAYS * DAY) },
  })
    .sort({ approvedAt: 1 })
    .limit(BATCH)
    .select('title slug companyName category city area jobType approvedAt')
    .populate('area', 'name')
    .populate('city', 'name')
    .lean();
  if (!jobs.length) return 0;

  const since = new Date(now.getTime() - DAY);
  const sentToday = new Map();
  let sent = 0;

  for (const job of jobs) {
    const filter = matchFilter({ ...job, city: job.city && job.city._id, area: job.area && job.area._id });
    const alerts = await JobAlert.find(filter).select('user').lean();
    const users = [...new Set(alerts.map((a) => String(a.user)))];
    const active = users.length ? await User.find({ _id: { $in: users }, status: 'active' }).distinct('_id') : [];
    const batch = [];
    for (const id of active.map(String)) {
      if (!sentToday.has(id)) sentToday.set(id, await Notification.countDocuments({ user: id, type: 'job.alert', createdAt: { $gte: since } }));
      if (sentToday.get(id) >= JOB_ALERT_DAILY_CAP) continue;
      sentToday.set(id, sentToday.get(id) + 1);
      const where = job.area ? job.area.name : job.city && job.city.name;
      batch.push({
        user: id,
        type: 'job.alert',
        messageKey: 'notifications.jobAlert',
        params: { jobTitle: job.title, companyName: job.companyName, place: where || {} },
        link: `/job/${job.slug}`,
      });
    }
    await notifyMany(batch);
    if (batch.length) await JobAlert.updateMany({ ...filter, user: { $in: batch.map((b) => b.user) } }, { $set: { lastNotifiedAt: now } });
    await Job.updateOne({ _id: job._id }, { $set: { alertsSentAt: now } });
    sent += batch.length;
  }
  return sent;
}

module.exports = { listAlerts, createAlert, updateAlert, deleteAlert, sendJobAlerts };
