const { DesignerProfile, WorkerProfile, User } = require('../models');
const AppError = require('../utils/app-error');
const { USER_STATUS } = require('../constants');
const { place, resolvePlaces, resolvedMeta } = require('./place.service');
const { logContact, blockedUserIds } = require('./jobs.service');
const { escapeRegex } = require('../utils/regex');

const CARD_FIELDS = 'worker user city area experienceYears designCategories software rate availability headline isVerified isFeatured featuredUntil lastActiveAt createdAt';

function isFeaturedNow(d, now = new Date()) {
  return Boolean(d.isFeatured && (!d.featuredUntil || d.featuredUntil > now));
}

function photoUrl(worker) {
  return worker && worker.photo && worker.photo.moderation !== 'removed' ? worker.photo.url : null;
}

function toCard(d) {
  return {
    id: String(d._id),
    name: d.worker ? d.worker.fullName : null,
    photoUrl: photoUrl(d.worker),
    headline: d.headline || null,
    designCategories: d.designCategories,
    software: d.software,
    city: place(d.city),
    area: place(d.area),
    experienceYears: d.experienceYears,
    rate: d.rate && d.rate.per ? d.rate : null,
    availability: d.availability,
    isVerified: d.isVerified,
    isFeatured: isFeaturedNow(d),
    lastActiveAt: d.lastActiveAt,
  };
}

function populateCard(query) {
  return query
    .populate({ path: 'worker', select: 'fullName photo', populate: { path: 'photo', select: 'url moderation' } })
    .populate('city', 'slug name')
    .populate('area', 'slug name');
}

async function searchDesigners(query) {
  const now = new Date();
  const resolved = await resolvePlaces({ city: query.city, area: query.area });
  const meta = { page: query.page, limit: query.limit, total: 0, totalPages: 0, filters: resolvedMeta(resolved) };
  if (resolved.missing) return { items: [], meta };

  const filter = { isListed: true };
  const and = [];
  const blocked = await blockedUserIds();
  if (blocked.length) filter.user = { $nin: blocked };
  if (resolved.city) filter.city = resolved.city._id;
  if (resolved.area) filter.area = resolved.area._id;
  if (query.category) filter.designCategories = { $in: query.category };
  if (query.software) filter.software = { $in: query.software };
  if (query.availability) filter.availability = query.availability;
  if (query.minExperience != null) filter.experienceYears = { $gte: query.minExperience };
  if (query.ratePer) filter['rate.per'] = query.ratePer;
  if (query.featured) {
    filter.isFeatured = true;
    and.push({ $or: [{ featuredUntil: null }, { featuredUntil: { $gt: now } }] });
  }
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    const workers = await WorkerProfile.find({ fullName: rx }).select('_id').limit(500).lean();
    and.push({ $or: [{ headline: rx }, { worker: { $in: workers.map((w) => w._id) } }, { software: query.q.toLowerCase() }] });
  }
  if (and.length) filter.$and = and;

  const sort = query.sort === 'experience' ? { experienceYears: -1, lastActiveAt: -1, _id: -1 } : { isFeatured: -1, lastActiveAt: -1, _id: -1 };
  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    populateCard(DesignerProfile.find(filter).select(CARD_FIELDS).sort(sort).skip(skip).limit(query.limit)).lean(),
    DesignerProfile.countDocuments(filter),
  ]);

  meta.total = total;
  meta.totalPages = Math.ceil(total / query.limit);
  return { items: docs.map(toCard), meta };
}

async function loadListed(id, select) {
  const designer = await DesignerProfile.findOne({ _id: id, isListed: true }).select(select).lean();
  if (!designer) throw AppError.notFound('Designer');
  const owner = await User.findById(designer.user).select('status mobile').lean();
  if (!owner || owner.status === USER_STATUS.BLOCKED) throw AppError.notFound('Designer');
  return { designer, owner };
}

async function getDesigner(id) {
  await loadListed(id, '_id user');
  const d = await DesignerProfile.findById(id)
    .select(`${CARD_FIELDS} products portfolio`)
    .populate({ path: 'worker', select: 'fullName photo about skills whatsapp jobTypes', populate: { path: 'photo', select: 'url moderation' } })
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate({ path: 'portfolio', select: 'url caption width height moderation', match: { moderation: 'approved' } })
    .lean();

  return {
    ...toCard(d),
    about: d.worker ? d.worker.about || null : null,
    skills: d.worker ? d.worker.skills || [] : [],
    products: d.products || [],
    hasWhatsapp: true,
    memberSince: d.createdAt,
    portfolio: (d.portfolio || []).filter(Boolean).map((f) => ({ id: String(f._id), url: f.url, caption: f.caption || null, width: f.width || null, height: f.height || null })),
  };
}

async function contactForDesigner({ designerId, channel, user }) {
  const { designer, owner } = await loadListed(designerId, 'user worker');
  const worker = await WorkerProfile.findById(designer.worker).select('whatsapp').lean();
  await logContact({ from: user.id, toUser: designer.user, channel });
  return { phone: owner.mobile, whatsapp: (worker && worker.whatsapp) || owner.mobile };
}

module.exports = { searchDesigners, getDesigner, contactForDesigner };
