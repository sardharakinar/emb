const { WorkerProfile, DesignerProfile, Location, JobCategory, MasterData, PortfolioFile } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { place } = require('./place.service');
const storage = require('./storage.service');

const PORTFOLIO_LIMIT = 20;

function profileRequired() {
  return new AppError(409, CODES.PROFILE_REQUIRED, 'Please complete your worker profile first');
}

function fileDto(file) {
  if (!file || !file._id) return null;
  return {
    id: String(file._id),
    url: file.url,
    caption: file.caption || null,
    width: file.width || null,
    height: file.height || null,
    moderation: file.moderation,
    createdAt: file.createdAt,
  };
}

function completeness(profile) {
  const checks = {
    photo: Boolean(profile.photo),
    whatsapp: Boolean(profile.whatsapp),
    area: Boolean(profile.area),
    categories: profile.categories.length > 0,
    skills: profile.skills.length > 0,
    expectedSalary: Boolean(profile.expectedSalary && profile.expectedSalary.paymentType),
    jobTypes: profile.jobTypes.length > 0,
    about: Boolean(profile.about),
  };
  const done = Object.values(checks).filter(Boolean).length + 2;
  const total = Object.keys(checks).length + 2;
  return { percent: Math.round((done / total) * 100), missing: Object.keys(checks).filter((k) => !checks[k]) };
}

function designerDto(d) {
  if (!d) return null;
  return {
    id: String(d._id),
    designCategories: d.designCategories,
    software: d.software,
    products: d.products,
    rate: d.rate && d.rate.per ? d.rate : null,
    availability: d.availability,
    headline: d.headline || null,
    isListed: d.isListed,
    isVerified: d.isVerified,
    isFeatured: d.isFeatured,
    lastActiveAt: d.lastActiveAt,
  };
}

async function loadProfile(userId) {
  return WorkerProfile.findOne({ user: userId })
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate('categories', 'slug name')
    .populate({ path: 'photo', select: 'url caption width height moderation createdAt' })
    .populate({ path: 'portfolio', select: 'url caption width height moderation createdAt' })
    .lean();
}

async function getProfile(userId) {
  const profile = await loadProfile(userId);
  if (!profile) return null;
  const designer = await DesignerProfile.findOne({ user: userId }).lean();
  return {
    id: String(profile._id),
    fullName: profile.fullName,
    whatsapp: profile.whatsapp || null,
    city: place(profile.city),
    area: place(profile.area),
    isFresher: profile.isFresher,
    experienceYears: profile.experienceYears,
    categories: (profile.categories || []).filter(Boolean).map(place),
    skills: profile.skills,
    software: profile.software,
    expectedSalary: profile.expectedSalary && profile.expectedSalary.paymentType ? profile.expectedSalary : null,
    jobTypes: profile.jobTypes,
    availability: profile.availability,
    about: profile.about || null,
    photo: fileDto(profile.photo),
    portfolio: (profile.portfolio || []).filter(Boolean).map(fileDto),
    portfolioLimit: PORTFOLIO_LIMIT,
    isVerified: profile.isVerified,
    completeness: completeness(profile),
    designer: designerDto(designer),
    updatedAt: profile.updatedAt,
  };
}

async function assertMasterSlugs(type, slugs, field) {
  if (!slugs.length) return;
  const found = await MasterData.find({ type, slug: { $in: slugs }, isActive: true }).select('slug').lean();
  const known = new Set(found.map((f) => f.slug));
  const unknown = slugs.filter((s) => !known.has(s));
  if (unknown.length) throw AppError.validation([{ source: 'body', field, message: `Unknown ${type}: ${unknown.join(', ')}` }]);
}

async function checkPlaces({ city, area, categories }) {
  const issues = [];
  const cityDoc = await Location.findOne({ _id: city, type: 'city', isActive: true }).select('_id').lean();
  if (!cityDoc) issues.push({ source: 'body', field: 'city', message: 'Choose a city from the list' });
  if (area && cityDoc) {
    const areaDoc = await Location.findOne({ _id: area, type: 'area', parent: city, isActive: true }).select('_id').lean();
    if (!areaDoc) issues.push({ source: 'body', field: 'area', message: 'Choose an area of the selected city' });
  }
  if (categories && categories.length) {
    const count = await JobCategory.countDocuments({ _id: { $in: categories }, isActive: true });
    if (count !== categories.length) issues.push({ source: 'body', field: 'categories', message: 'Choose categories from the list' });
  }
  if (issues.length) throw AppError.validation(issues);
}

async function syncDesigner(worker) {
  await DesignerProfile.updateOne(
    { worker: worker._id },
    {
      $set: {
        city: worker.city,
        area: worker.area || null,
        experienceYears: worker.experienceYears,
        portfolio: worker.portfolio,
        lastActiveAt: new Date(),
      },
    },
  );
}

async function saveProfile(userId, input) {
  await checkPlaces(input);
  await Promise.all([assertMasterSlugs('skill', input.skills, 'skills'), assertMasterSlugs('software', input.software, 'software')]);

  const changes = {
    fullName: input.fullName,
    whatsapp: input.whatsapp || undefined,
    city: input.city,
    area: input.area || undefined,
    isFresher: input.isFresher,
    experienceYears: input.experienceYears,
    categories: input.categories,
    skills: input.skills,
    software: input.software,
    expectedSalary: input.expectedSalary || undefined,
    jobTypes: input.jobTypes,
    availability: input.availability,
    about: input.about || undefined,
  };

  let worker = await WorkerProfile.findOne({ user: userId });
  const isNew = !worker;
  if (!worker) worker = new WorkerProfile({ user: userId });
  for (const [key, value] of Object.entries(changes)) worker.set(key, value);
  await worker.save();
  await syncDesigner(worker);
  return { profile: await getProfile(userId), isNew };
}

async function saveDesignerListing(userId, input) {
  const worker = await WorkerProfile.findOne({ user: userId }).lean();
  if (!worker) throw profileRequired();
  await Promise.all([assertMasterSlugs('software', input.software, 'software'), assertMasterSlugs('product', input.products, 'products')]);

  const fields = {
    designCategories: input.designCategories,
    software: input.software,
    products: input.products,
    rate: input.rate || undefined,
    availability: input.availability,
    headline: input.headline || undefined,
    isListed: input.isListed,
    city: worker.city,
    area: worker.area || null,
    experienceYears: worker.experienceYears,
    portfolio: worker.portfolio,
    lastActiveAt: new Date(),
  };

  let designer = await DesignerProfile.findOne({ user: userId });
  const isNew = !designer;
  if (!designer) designer = new DesignerProfile({ user: userId, worker: worker._id });
  for (const [key, value] of Object.entries(fields)) designer.set(key, value);
  if (!input.rate) designer.set('rate', undefined);
  if (!input.headline) designer.set('headline', undefined);
  await designer.save();
  return { profile: await getProfile(userId), isNew };
}

async function attachFile(userId, file) {
  const worker = await WorkerProfile.findOne({ user: userId });
  if (!worker) throw profileRequired();
  let replaced = null;
  if (file.kind === 'profile-photo') {
    replaced = worker.photo;
    worker.photo = file._id;
  } else {
    if (worker.portfolio.length >= PORTFOLIO_LIMIT) {
      throw new AppError(409, CODES.LIMIT_REACHED, `You can add up to ${PORTFOLIO_LIMIT} portfolio images`);
    }
    worker.portfolio.push(file._id);
  }
  await worker.save();
  await syncDesigner(worker);
  if (replaced && String(replaced) !== String(file._id)) {
    const old = await PortfolioFile.findOne({ _id: replaced, owner: userId });
    if (old) {
      await old.softDelete();
      await storage.removeQuietly(old.r2Key);
    }
  }
}

async function removeFile(userId, fileId) {
  const file = await PortfolioFile.findOne({ _id: fileId, owner: userId });
  if (!file) throw AppError.notFound('File');
  const worker = await WorkerProfile.findOne({ user: userId });
  if (worker) {
    worker.portfolio = worker.portfolio.filter((id) => String(id) !== String(file._id));
    if (worker.photo && String(worker.photo) === String(file._id)) worker.photo = undefined;
    await worker.save();
    await syncDesigner(worker);
  }
  await file.softDelete();
  await storage.removeQuietly(file.r2Key);
  return getProfile(userId);
}

async function requireWorkerProfile(userId, select = '_id fullName') {
  const worker = await WorkerProfile.findOne({ user: userId }).select(select).lean();
  if (!worker) throw profileRequired();
  return worker;
}

module.exports = { getProfile, saveProfile, saveDesignerListing, attachFile, removeFile, requireWorkerProfile, fileDto, checkPlaces, assertMasterSlugs, PORTFOLIO_LIMIT };
