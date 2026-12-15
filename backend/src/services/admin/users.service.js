const { User, WorkerProfile, EmployerProfile, DesignerProfile, Job, JobApplication, ContactLog, Report } = require('../../models');
const { notify } = require('../notify');
const AppError = require('../../utils/app-error');
const { JOB_STATUS, USER_STATUS, USER_ROLES } = require('../../constants');
const { escapeRegex } = require('../../utils/regex');
const { place } = require('../place.service');
const { fileDto } = require('../worker.service');
const tokens = require('../token.service');
const { record } = require('./audit');

async function namesFor(users) {
  const ids = users.map((u) => u._id);
  const [workers, employers] = await Promise.all([
    WorkerProfile.find({ user: { $in: ids } }).select('user fullName isVerified').lean(),
    EmployerProfile.find({ user: { $in: ids } }).select('user companyName verification.status').lean(),
  ]);
  const map = new Map();
  for (const w of workers) map.set(String(w.user), { name: w.fullName, verified: Boolean(w.isVerified), hasProfile: true });
  for (const e of employers) map.set(String(e.user), { name: e.companyName, verified: e.verification?.status === 'verified', verification: e.verification?.status || 'none', hasProfile: true });
  return map;
}

function rowDto(user, extra = {}) {
  return {
    id: String(user._id),
    mobile: user.mobile,
    role: user.role,
    status: user.status,
    name: extra.name || null,
    hasProfile: Boolean(extra.hasProfile),
    verified: Boolean(extra.verified),
    verification: extra.verification || null,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt || null,
  };
}

async function listUsers({ q, role, status, page, limit }) {
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (q) {
    const digits = q.replace(/\D/g, '');
    if (digits.length >= 4 && digits.length === q.replace(/[\s+\-()]/g, '').length) {
      filter.mobile = new RegExp(escapeRegex(digits));
    } else {
      const pattern = new RegExp(escapeRegex(q), 'i');
      const [workers, employers] = await Promise.all([
        WorkerProfile.find({ fullName: pattern }).select('user').limit(500).lean(),
        EmployerProfile.find({ companyName: pattern }).select('user').limit(500).lean(),
      ]);
      filter._id = { $in: [...workers, ...employers].map((p) => p.user) };
    }
  }
  const [docs, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  const names = await namesFor(docs);
  return { items: docs.map((u) => rowDto(u, names.get(String(u._id)))), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function loadUser(id) {
  const user = await User.findById(id).lean();
  if (!user) throw AppError.notFound('User');
  return user;
}

async function getUser(id) {
  const user = await loadUser(id);
  const names = await namesFor([user]);
  const base = rowDto(user, names.get(String(user._id)));
  const [contactsMade, reportsAgainst] = await Promise.all([
    ContactLog.countDocuments({ from: user._id }),
    Report.countDocuments({ targetType: 'user', targetId: user._id }),
  ]);

  if (user.role === USER_ROLES.WORKER) {
    const worker = await WorkerProfile.findOne({ user: user._id })
      .populate('city', 'slug name')
      .populate('area', 'slug name')
      .populate('categories', 'slug name')
      .populate('photo', 'url caption width height moderation createdAt')
      .lean();
    const [designer, applications] = await Promise.all([
      DesignerProfile.findOne({ user: user._id }).select('isListed isVerified isFeatured headline').lean(),
      worker ? JobApplication.countDocuments({ worker: worker._id }) : 0,
    ]);
    return {
      ...base,
      counts: { applications, contactsMade, reportsAgainst },
      worker: worker
        ? {
            id: String(worker._id),
            fullName: worker.fullName,
            whatsapp: worker.whatsapp || null,
            city: place(worker.city),
            area: place(worker.area),
            isFresher: worker.isFresher,
            experienceYears: worker.experienceYears,
            categories: (worker.categories || []).filter(Boolean).map(place),
            skills: worker.skills,
            about: worker.about || null,
            photo: fileDto(worker.photo),
            portfolioCount: (worker.portfolio || []).length,
            isVerified: Boolean(worker.isVerified),
          }
        : null,
      designer: designer ? { id: String(designer._id), isListed: designer.isListed, isVerified: designer.isVerified, isFeatured: designer.isFeatured, headline: designer.headline || null } : null,
    };
  }

  const employer = await EmployerProfile.findOne({ user: user._id })
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate('logo', 'url caption width height moderation createdAt')
    .lean();
  const jobs = employer
    ? await Job.aggregate([{ $match: { employer: employer._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }])
    : [];
  const jobCounts = Object.fromEntries(Object.values(JOB_STATUS).map((s) => [s, 0]));
  for (const j of jobs) jobCounts[j._id] = j.n;
  return {
    ...base,
    counts: { contactsMade, reportsAgainst, jobs: jobCounts },
    employer: employer
      ? {
          id: String(employer._id),
          companyName: employer.companyName,
          ownerName: employer.ownerName || null,
          gstNumber: employer.gstNumber || null,
          address: employer.address || null,
          city: place(employer.city),
          area: place(employer.area),
          machineCount: employer.machineCount ?? null,
          products: employer.products || [],
          about: employer.about || null,
          logo: fileDto(employer.logo),
          verification: {
            status: employer.verification?.status || 'none',
            note: employer.verification?.note || null,
            reviewedAt: employer.verification?.reviewedAt || null,
          },
        }
      : null,
  };
}

async function closeLiveJobs(userId) {
  const employer = await EmployerProfile.findOne({ user: userId }).select('_id').lean();
  if (!employer) return 0;
  const result = await Job.updateMany(
    { employer: employer._id, status: { $in: [JOB_STATUS.APPROVED, JOB_STATUS.PENDING] } },
    { $set: { status: JOB_STATUS.CLOSED, closedAt: new Date() } },
  );
  return result.modifiedCount || 0;
}

async function setStatus(actor, id, { status, reason }) {
  const user = await User.findById(id);
  if (!user) throw AppError.notFound('User');
  const before = user.status;
  if (before === status) return getUser(id);
  user.status = status;
  await user.save();
  let jobsClosed = 0;
  if (status === USER_STATUS.BLOCKED) {
    await tokens.revokeAllForSubject('user', user._id, 'blocked');
    jobsClosed = await closeLiveJobs(user._id);
  }
  await record(actor, {
    action: status === USER_STATUS.BLOCKED ? 'user.block' : 'user.unblock',
    entity: 'User',
    entityId: user._id,
    before: { status: before },
    after: { status, reason: reason || undefined, jobsClosed: jobsClosed || undefined },
  });
  return getUser(id);
}

async function setVerified(actor, id, { verified, note }) {
  const user = await loadUser(id);
  if (user.role === USER_ROLES.WORKER) {
    const worker = await WorkerProfile.findOne({ user: user._id });
    if (!worker) throw AppError.conflict('This worker has no profile yet');
    const before = worker.isVerified;
    worker.isVerified = verified;
    await worker.save();
    await DesignerProfile.updateOne({ user: user._id }, { $set: { isVerified: verified } });
    await record(actor, { action: 'worker.verify', entity: 'WorkerProfile', entityId: worker._id, before: { isVerified: before }, after: { isVerified: verified } });
    return getUser(id);
  }

  const employer = await EmployerProfile.findOne({ user: user._id });
  if (!employer) throw AppError.conflict('This employer has no company profile yet');
  const before = employer.verification?.status || 'none';
  const status = verified ? 'verified' : 'rejected';
  employer.set('verification.status', status);
  employer.set('verification.note', note || undefined);
  employer.set('verification.reviewedBy', actor.id);
  employer.set('verification.reviewedAt', new Date());
  await employer.save();
  await notify({
    user: user._id,
    type: verified ? 'company.verified' : 'company.verification-rejected',
    messageKey: verified ? 'notifications.companyVerified' : 'notifications.companyVerificationRejected',
    params: { note: note || '' },
    link: '/account/company#verification',
  });
  await record(actor, { action: verified ? 'employer.verify' : 'employer.verify-reject', entity: 'EmployerProfile', entityId: employer._id, before: { status: before }, after: { status, note } });
  return getUser(id);
}

module.exports = { listUsers, getUser, setStatus, setVerified, closeLiveJobs };
