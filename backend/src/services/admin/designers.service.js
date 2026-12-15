const { DesignerProfile, WorkerProfile, EmployerProfile, PortfolioFile, User } = require('../../models');
const AppError = require('../../utils/app-error');
const { escapeRegex } = require('../../utils/regex');
const { place } = require('../place.service');
const { fileDto } = require('../worker.service');
const storage = require('../storage.service');
const { record, pick } = require('./audit');

const DAY = 24 * 60 * 60 * 1000;
const DESIGNER_FIELDS = ['isListed', 'isVerified', 'isFeatured', 'featuredUntil'];

function designerDto(d, pendingFiles = 0) {
  return {
    id: String(d._id),
    userId: d.user && d.user._id ? String(d.user._id) : String(d.user),
    mobile: d.user?.mobile || null,
    userStatus: d.user?.status || null,
    name: d.worker?.fullName || null,
    headline: d.headline || null,
    city: place(d.city),
    area: place(d.area),
    experienceYears: d.experienceYears,
    designCategories: d.designCategories,
    software: d.software,
    availability: d.availability,
    portfolioCount: (d.portfolio || []).length,
    pendingFiles,
    isListed: d.isListed,
    isVerified: d.isVerified,
    isFeatured: Boolean(d.isFeatured && (!d.featuredUntil || d.featuredUntil > new Date())),
    featuredUntil: d.featuredUntil || null,
    lastActiveAt: d.lastActiveAt,
    createdAt: d.createdAt,
  };
}

async function listDesigners({ q, listed, verified, featured, page, limit }) {
  const filter = {};
  if (listed !== undefined) filter.isListed = listed;
  if (verified !== undefined) filter.isVerified = verified;
  if (featured !== undefined) {
    const now = new Date();
    if (featured) filter.$and = [{ isFeatured: true }, { $or: [{ featuredUntil: null }, { featuredUntil: { $gt: now } }] }];
    else filter.$or = [{ isFeatured: false }, { featuredUntil: { $lte: now } }];
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    const workers = await WorkerProfile.find({ fullName: pattern }).select('_id').limit(500).lean();
    filter.$and = [...(filter.$and || []), { $or: [{ headline: pattern }, { worker: { $in: workers.map((w) => w._id) } }] }];
  }
  const [docs, total] = await Promise.all([
    DesignerProfile.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('worker', 'fullName')
      .populate('user', 'mobile status')
      .populate('city', 'slug name')
      .populate('area', 'slug name')
      .lean(),
    DesignerProfile.countDocuments(filter),
  ]);
  const pending = docs.length
    ? await PortfolioFile.aggregate([
        { $match: { owner: { $in: docs.map((d) => d.user._id || d.user) }, moderation: 'pending' } },
        { $group: { _id: '$owner', n: { $sum: 1 } } },
      ])
    : [];
  const pendingByUser = new Map(pending.map((p) => [String(p._id), p.n]));
  return {
    items: docs.map((d) => designerDto(d, pendingByUser.get(String(d.user._id || d.user)) || 0)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

async function updateDesigner(actor, id, { isVerified, isListed, featured, featuredDays }) {
  const designer = await DesignerProfile.findById(id);
  if (!designer) throw AppError.notFound('Designer');
  const before = pick(designer, DESIGNER_FIELDS);
  if (isVerified !== undefined) designer.isVerified = isVerified;
  if (isListed !== undefined) designer.isListed = isListed;
  if (featured !== undefined) {
    designer.isFeatured = featured;
    designer.featuredUntil = featured ? new Date(Date.now() + featuredDays * DAY) : undefined;
  }
  await designer.save();
  if (isVerified !== undefined) await WorkerProfile.updateOne({ _id: designer.worker }, { $set: { isVerified } });
  await record(actor, { action: 'designer.update', entity: 'DesignerProfile', entityId: designer._id, before, after: pick(designer, DESIGNER_FIELDS) });
  const fresh = await DesignerProfile.findById(id).populate('worker', 'fullName').populate('user', 'mobile status').populate('city', 'slug name').populate('area', 'slug name').lean();
  return designerDto(fresh);
}

async function ownerNames(files) {
  const owners = [...new Set(files.map((f) => String(f.owner)))];
  const [users, workers, employers] = await Promise.all([
    User.find({ _id: { $in: owners } }).select('mobile role status').lean(),
    WorkerProfile.find({ user: { $in: owners } }).select('user fullName').lean(),
    EmployerProfile.find({ user: { $in: owners } }).select('user companyName').lean(),
  ]);
  const map = new Map(users.map((u) => [String(u._id), { userId: String(u._id), mobile: u.mobile, role: u.role, status: u.status, name: null }]));
  for (const w of workers) if (map.has(String(w.user))) map.get(String(w.user)).name = w.fullName;
  for (const e of employers) if (map.has(String(e.user))) map.get(String(e.user)).name = e.companyName;
  return map;
}

async function listFiles({ moderation, kind, page, limit }) {
  const filter = { moderation };
  if (kind) filter.kind = kind;
  const [docs, total, counts] = await Promise.all([
    PortfolioFile.find(filter).sort({ createdAt: moderation === 'pending' ? 1 : -1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    PortfolioFile.countDocuments(filter),
    PortfolioFile.aggregate([{ $match: { moderation: 'pending' } }, { $group: { _id: '$kind', n: { $sum: 1 } } }]),
  ]);
  const owners = await ownerNames(docs);
  const pendingByKind = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  return {
    items: docs.map((f) => ({ ...fileDto(f), kind: f.kind, sizeBytes: f.sizeBytes, owner: owners.get(String(f.owner)) || null })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), pendingByKind },
  };
}

async function detachFile(file) {
  if (file.kind === 'logo') {
    await EmployerProfile.updateOne({ user: file.owner, logo: file._id }, { $unset: { logo: 1 } });
    return;
  }
  await WorkerProfile.updateOne({ user: file.owner, photo: file._id }, { $unset: { photo: 1 } });
  await WorkerProfile.updateOne({ user: file.owner }, { $pull: { portfolio: file._id } });
  await DesignerProfile.updateOne({ user: file.owner }, { $pull: { portfolio: file._id } });
}

async function moderateFile(actor, id, { moderation }) {
  const file = await PortfolioFile.findById(id);
  if (!file) throw AppError.notFound('File');
  const before = { moderation: file.moderation };
  file.moderation = moderation;
  await file.save();
  if (moderation === 'removed') {
    await detachFile(file);
    await file.softDelete();
    await storage.removeQuietly(file.r2Key);
  }
  await record(actor, { action: `file.${moderation === 'approved' ? 'approve' : 'remove'}`, entity: 'PortfolioFile', entityId: file._id, before, after: { moderation, kind: file.kind, owner: String(file.owner) } });
  return { id: String(file._id), moderation };
}

module.exports = { listDesigners, updateDesigner, listFiles, moderateFile };
