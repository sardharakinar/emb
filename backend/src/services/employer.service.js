const { EmployerProfile, Job, PortfolioFile } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { place } = require('./place.service');
const storage = require('./storage.service');
const { fileDto, checkPlaces, assertMasterSlugs } = require('./worker.service');

function profileRequired() {
  return new AppError(409, CODES.PROFILE_REQUIRED, 'Please complete your company profile first');
}

function completeness(profile) {
  const checks = {
    logo: Boolean(profile.logo),
    ownerName: Boolean(profile.ownerName),
    address: Boolean(profile.address),
    area: Boolean(profile.area),
    machineCount: profile.machineCount != null,
    products: (profile.products || []).length > 0,
    about: Boolean(profile.about),
  };
  const done = Object.values(checks).filter(Boolean).length + 2;
  const total = Object.keys(checks).length + 2;
  return { percent: Math.round((done / total) * 100), missing: Object.keys(checks).filter((k) => !checks[k]) };
}

async function getProfile(userId) {
  const profile = await EmployerProfile.findOne({ user: userId })
    .populate('city', 'slug name')
    .populate('area', 'slug name')
    .populate({ path: 'logo', select: 'url caption width height moderation createdAt' })
    .lean();
  if (!profile) return null;
  const verification = profile.verification || {};
  return {
    id: String(profile._id),
    companyName: profile.companyName,
    ownerName: profile.ownerName || null,
    gstNumber: profile.gstNumber || null,
    address: profile.address || null,
    city: place(profile.city),
    area: place(profile.area),
    machineCount: profile.machineCount ?? null,
    products: profile.products || [],
    about: profile.about || null,
    logo: fileDto(profile.logo),
    verification: { status: verification.status || 'none', note: verification.note || null, reviewedAt: verification.reviewedAt || null },
    isVerified: verification.status === 'verified',
    completeness: completeness(profile),
    updatedAt: profile.updatedAt,
  };
}

async function saveProfile(userId, input) {
  await checkPlaces({ city: input.city, area: input.area });
  await assertMasterSlugs('product', input.products, 'products');

  let employer = await EmployerProfile.findOne({ user: userId });
  const isNew = !employer;
  if (!employer) employer = new EmployerProfile({ user: userId });

  const previousName = employer.companyName;
  const previousGst = employer.gstNumber || null;
  const changes = {
    companyName: input.companyName,
    ownerName: input.ownerName || undefined,
    gstNumber: input.gstNumber || undefined,
    address: input.address || undefined,
    city: input.city,
    area: input.area || undefined,
    machineCount: input.machineCount ?? undefined,
    products: input.products,
    about: input.about || undefined,
  };
  for (const [key, value] of Object.entries(changes)) employer.set(key, value);

  const status = employer.verification && employer.verification.status;
  const identityChanged = !isNew && (previousName !== input.companyName || previousGst !== (input.gstNumber || null));
  if (identityChanged && (status === 'verified' || status === 'pending')) {
    employer.set('verification.status', 'none');
    employer.set('verification.note', 'Company name or GST number changed. Please request verification again.');
  }

  await employer.save();
  if (!isNew && previousName !== input.companyName) {
    await Job.updateMany({ employer: employer._id }, { $set: { companyName: input.companyName } });
  }
  return { profile: await getProfile(userId), isNew };
}

async function requestVerification(userId, { gstNumber }) {
  const employer = await EmployerProfile.findOne({ user: userId });
  if (!employer) throw profileRequired();
  const status = (employer.verification && employer.verification.status) || 'none';
  if (status === 'pending') throw new AppError(409, CODES.NOT_ALLOWED, 'Your verification request is already being reviewed');
  if (status === 'verified') throw new AppError(409, CODES.NOT_ALLOWED, 'Your company is already verified');
  if (gstNumber) employer.gstNumber = gstNumber;
  if (!employer.gstNumber) {
    throw AppError.validation([{ source: 'body', field: 'gstNumber', message: 'Add your GST number to request verification' }]);
  }
  employer.set('verification.status', 'pending');
  employer.set('verification.note', undefined);
  employer.set('verification.reviewedBy', undefined);
  employer.set('verification.reviewedAt', undefined);
  await employer.save();
  return getProfile(userId);
}

async function requireEmployerProfile(userId, select = '_id companyName verification user') {
  const employer = await EmployerProfile.findOne({ user: userId }).select(select).lean();
  if (!employer) throw profileRequired();
  return employer;
}

async function removeStoredFile(userId, fileId) {
  if (!fileId) return;
  const file = await PortfolioFile.findOne({ _id: fileId, owner: userId });
  if (!file) return;
  await file.softDelete();
  await storage.removeQuietly(file.r2Key);
}

async function attachLogo(userId, file) {
  const employer = await EmployerProfile.findOne({ user: userId });
  if (!employer) throw profileRequired();
  const replaced = employer.logo;
  employer.logo = file._id;
  await employer.save();
  if (replaced && String(replaced) !== String(file._id)) await removeStoredFile(userId, replaced);
}

async function removeLogo(userId) {
  const employer = await EmployerProfile.findOne({ user: userId });
  if (!employer) throw profileRequired();
  const fileId = employer.logo;
  if (!fileId) throw AppError.notFound('Logo');
  employer.logo = undefined;
  await employer.save();
  await removeStoredFile(userId, fileId);
  return getProfile(userId);
}

module.exports = { getProfile, saveProfile, requestVerification, requireEmployerProfile, attachLogo, removeLogo, profileRequired };
