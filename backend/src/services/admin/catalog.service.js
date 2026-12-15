const { JobCategory, Location, MasterData, Job, WorkerProfile, EmployerProfile, DesignerProfile } = require('../../models');
const AppError = require('../../utils/app-error');
const CODES = require('../../constants/error-codes');
const { escapeRegex } = require('../../utils/regex');
const { record, pick } = require('./audit');

const CATALOG_FIELDS = ['name', 'slug', 'icon', 'sortOrder', 'isActive', 'type', 'parent', 'point'];

function inUse(what, count) {
  return new AppError(409, CODES.NOT_ALLOWED, `This ${what} is used ${count} time(s). Turn it off instead of deleting it`, { count });
}

function slugLocked() {
  return AppError.validation([{ source: 'body', field: 'slug', message: 'The slug cannot be changed after creation because it is part of page addresses' }]);
}

function nameDto(name) {
  return { en: name?.en || '', hi: name?.hi || null, gu: name?.gu || null };
}

function cleanName(name) {
  return { en: name.en, hi: name.hi || undefined, gu: name.gu || undefined };
}

function categoryDto(c) {
  return { id: String(c._id), slug: c.slug, name: nameDto(c.name), icon: c.icon || null, sortOrder: c.sortOrder, isActive: c.isActive, jobCount: c.jobCount || 0, updatedAt: c.updatedAt };
}

async function listCategories() {
  const docs = await JobCategory.find().sort({ sortOrder: 1, 'name.en': 1 }).lean();
  return docs.map(categoryDto);
}

async function createCategory(actor, input) {
  if (await JobCategory.exists({ slug: input.slug }).setOptions({ withDeleted: true })) throw AppError.conflict('A category with this slug already exists');
  const doc = await JobCategory.create({ ...input, name: cleanName(input.name), icon: input.icon || undefined });
  await record(actor, { action: 'category.create', entity: 'JobCategory', entityId: doc._id, after: pick(doc, CATALOG_FIELDS) });
  return categoryDto(doc.toObject({ transform: false }));
}

async function updateCategory(actor, id, input) {
  const doc = await JobCategory.findById(id);
  if (!doc) throw AppError.notFound('Category');
  if (doc.slug !== input.slug) throw slugLocked();
  const before = pick(doc, CATALOG_FIELDS);
  doc.set({ name: cleanName(input.name), icon: input.icon || undefined, sortOrder: input.sortOrder, isActive: input.isActive });
  await doc.save();
  await record(actor, { action: 'category.update', entity: 'JobCategory', entityId: doc._id, before, after: pick(doc, CATALOG_FIELDS) });
  return categoryDto(doc.toObject({ transform: false }));
}

async function deleteCategory(actor, id) {
  const doc = await JobCategory.findById(id);
  if (!doc) throw AppError.notFound('Category');
  const used = (await Job.countDocuments({ category: doc._id }).setOptions({ withDeleted: true })) + (await WorkerProfile.countDocuments({ categories: doc._id }));
  if (used) throw inUse('category', used);
  const before = pick(doc, CATALOG_FIELDS);
  await doc.softDelete();
  await record(actor, { action: 'category.delete', entity: 'JobCategory', entityId: doc._id, before });
  return { id: String(doc._id), deleted: true };
}

function locationDto(l, children = 0) {
  return {
    id: String(l._id),
    type: l.type,
    slug: l.slug,
    name: nameDto(l.name),
    parent: l.parent ? String(l.parent) : null,
    sortOrder: l.sortOrder,
    isActive: l.isActive,
    lat: l.point ? l.point.coordinates[1] : null,
    lng: l.point ? l.point.coordinates[0] : null,
    children,
    updatedAt: l.updatedAt,
  };
}

async function listLocations({ type, parent, q, page, limit }) {
  const filter = {};
  if (type) filter.type = type;
  if (parent) filter.parent = parent;
  if (q) filter.$or = [{ 'name.en': new RegExp(escapeRegex(q), 'i') }, { slug: new RegExp(escapeRegex(q), 'i') }];
  const [docs, total] = await Promise.all([
    Location.find(filter).sort({ sortOrder: 1, 'name.en': 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Location.countDocuments(filter),
  ]);
  const childCounts = docs.length
    ? await Location.aggregate([{ $match: { parent: { $in: docs.map((d) => d._id) } } }, { $group: { _id: '$parent', n: { $sum: 1 } } }])
    : [];
  const byParent = new Map(childCounts.map((c) => [String(c._id), c.n]));
  return { items: docs.map((d) => locationDto(d, byParent.get(String(d._id)) || 0)), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function createLocation(actor, input) {
  if (await Location.exists({ type: input.type, parent: input.parent || null, slug: input.slug })) {
    throw AppError.conflict('This place already exists under the same parent');
  }
  const doc = new Location({ ...input, name: cleanName(input.name), parent: input.parent || null, point: input.point || undefined });
  await doc.save();
  await record(actor, { action: 'location.create', entity: 'Location', entityId: doc._id, after: pick(doc, CATALOG_FIELDS) });
  return locationDto(doc.toObject({ transform: false }));
}

async function updateLocation(actor, id, input) {
  const doc = await Location.findById(id);
  if (!doc) throw AppError.notFound('Location');
  if (doc.slug !== input.slug) throw slugLocked();
  if (doc.type !== input.type || String(doc.parent || '') !== String(input.parent || '')) {
    throw AppError.validation([{ source: 'body', field: 'parent', message: 'Type and parent cannot be changed. Create a new place instead' }]);
  }
  const before = pick(doc, CATALOG_FIELDS);
  doc.set({ name: cleanName(input.name), sortOrder: input.sortOrder, isActive: input.isActive });
  if (input.point !== undefined) doc.point = input.point || undefined;
  await doc.save();
  await record(actor, { action: 'location.update', entity: 'Location', entityId: doc._id, before, after: pick(doc, CATALOG_FIELDS) });
  return locationDto(doc.toObject({ transform: false }));
}

async function deleteLocation(actor, id) {
  const doc = await Location.findById(id);
  if (!doc) throw AppError.notFound('Location');
  const children = await Location.countDocuments({ parent: doc._id });
  if (children) throw new AppError(409, CODES.NOT_ALLOWED, 'Delete or move the places inside it first', { count: children });
  const field = doc.type === 'area' ? 'area' : 'city';
  const used = ['city', 'area'].includes(doc.type)
    ? (await Job.countDocuments({ [field]: doc._id }).setOptions({ withDeleted: true })) +
      (await WorkerProfile.countDocuments({ [field]: doc._id })) +
      (await EmployerProfile.countDocuments({ [field]: doc._id }))
    : 0;
  if (used) throw inUse('place', used);
  const before = pick(doc, CATALOG_FIELDS);
  await Location.deleteOne({ _id: doc._id });
  await record(actor, { action: 'location.delete', entity: 'Location', entityId: doc._id, before });
  return { id: String(doc._id), deleted: true };
}

function masterDto(m) {
  return { id: String(m._id), type: m.type, slug: m.slug, name: nameDto(m.name), sortOrder: m.sortOrder, isActive: m.isActive, updatedAt: m.updatedAt };
}

async function listMasterData({ type }) {
  const docs = await MasterData.find(type ? { type } : {}).sort({ type: 1, sortOrder: 1, 'name.en': 1 }).lean();
  return docs.map(masterDto);
}

async function createMasterData(actor, input) {
  if (await MasterData.exists({ type: input.type, slug: input.slug })) throw AppError.conflict('This item already exists');
  const doc = await MasterData.create({ ...input, name: cleanName(input.name) });
  await record(actor, { action: 'master-data.create', entity: 'MasterData', entityId: doc._id, after: pick(doc, CATALOG_FIELDS) });
  return masterDto(doc.toObject({ transform: false }));
}

async function updateMasterData(actor, id, input) {
  const doc = await MasterData.findById(id);
  if (!doc) throw AppError.notFound('Item');
  if (doc.slug !== input.slug || doc.type !== input.type) throw slugLocked();
  const before = pick(doc, CATALOG_FIELDS);
  doc.set({ name: cleanName(input.name), sortOrder: input.sortOrder, isActive: input.isActive });
  await doc.save();
  await record(actor, { action: 'master-data.update', entity: 'MasterData', entityId: doc._id, before, after: pick(doc, CATALOG_FIELDS) });
  return masterDto(doc.toObject({ transform: false }));
}

async function masterDataUsage(type, slug) {
  const counters = {
    skill: [() => Job.countDocuments({ skills: slug }), () => WorkerProfile.countDocuments({ skills: slug })],
    software: [() => WorkerProfile.countDocuments({ software: slug }), () => DesignerProfile.countDocuments({ software: slug })],
    product: [() => Job.countDocuments({ products: slug }), () => EmployerProfile.countDocuments({ products: slug }), () => DesignerProfile.countDocuments({ products: slug })],
    education: [() => Job.countDocuments({ education: slug })],
  };
  const counts = await Promise.all((counters[type] || []).map((fn) => fn()));
  return counts.reduce((a, b) => a + b, 0);
}

async function deleteMasterData(actor, id) {
  const doc = await MasterData.findById(id);
  if (!doc) throw AppError.notFound('Item');
  const used = await masterDataUsage(doc.type, doc.slug);
  if (used) throw inUse(doc.type, used);
  const before = pick(doc, CATALOG_FIELDS);
  await MasterData.deleteOne({ _id: doc._id });
  await record(actor, { action: 'master-data.delete', entity: 'MasterData', entityId: doc._id, before });
  return { id: String(doc._id), deleted: true };
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  listMasterData,
  createMasterData,
  updateMasterData,
  deleteMasterData,
};
