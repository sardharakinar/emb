const env = require('../config/env');
const { PortfolioFile, WorkerProfile, EmployerProfile } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { randomToken } = require('../utils/crypto');
const { signToken, readToken } = require('../utils/signed-token');
const { detectImageType, EXTENSIONS } = require('../utils/image-type');
const storage = require('./storage.service');
const worker = require('./worker.service');
const employer = require('./employer.service');

const PUT_EXPIRES_SEC = 300;
const TOKEN_TTL_MS = 30 * 60 * 1000;

const KIND_ROLE = { 'profile-photo': 'worker', portfolio: 'worker', logo: 'employer' };

function assertKindForRole(kind, role) {
  if (KIND_ROLE[kind] !== role) throw AppError.forbidden('This account cannot upload this kind of image');
}

async function checkProfileFor(userId, kind) {
  if (kind === 'logo') {
    if (!(await EmployerProfile.exists({ user: userId }))) throw employer.profileRequired();
    return;
  }
  const profile = await WorkerProfile.findOne({ user: userId }).select('portfolio').lean();
  if (!profile) throw new AppError(409, CODES.PROFILE_REQUIRED, 'Please complete your worker profile first');
  if (kind === 'portfolio' && profile.portfolio.length >= worker.PORTFOLIO_LIMIT) {
    throw new AppError(409, CODES.LIMIT_REACHED, `You can add up to ${worker.PORTFOLIO_LIMIT} portfolio images`);
  }
}

async function presign({ id: userId, role }, { kind, contentType, size }) {
  assertKindForRole(kind, role);
  await checkProfileFor(userId, kind);

  const key = `users/${userId}/${kind}/${Date.now().toString(36)}-${randomToken(9)}.${EXTENSIONS[contentType]}`;
  const uploadUrl = storage.presignPut({ key, contentType, size, expiresIn: PUT_EXPIRES_SEC });
  const uploadToken = signToken({ k: key, o: userId, kind, ct: contentType, sz: size, e: Date.now() + TOKEN_TTL_MS }, env.uploadSecret);

  return {
    uploadUrl,
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    uploadToken,
    expiresInSec: PUT_EXPIRES_SEC,
    maxBytes: size,
  };
}

async function confirm({ id: userId, role }, { uploadToken, caption, width, height }) {
  const result = readToken(uploadToken, env.uploadSecret);
  if (!result.ok) {
    if (result.reason === 'expired') throw new AppError(400, CODES.UPLOAD_EXPIRED, 'This upload has expired. Please choose the image again');
    throw new AppError(400, CODES.UPLOAD_INVALID, 'Upload token is not valid');
  }
  const { k: key, o: owner, kind, ct: contentType, sz: size } = result.payload;
  if (owner !== userId) throw AppError.forbidden('This upload belongs to another account');
  assertKindForRole(kind, role);

  const existing = await PortfolioFile.findOne({ r2Key: key }).setOptions({ withDeleted: true }).lean();
  if (existing) throw AppError.conflict('This upload was already saved');

  const info = await storage.stat(key);
  if (!info) throw new AppError(400, CODES.UPLOAD_MISSING, 'The image was not uploaded. Please try again');
  const head = info.size > 0 ? await storage.readStart(key, 16) : Buffer.alloc(0);
  if (info.size !== size || detectImageType(head) !== contentType) {
    await storage.removeQuietly(key);
    throw new AppError(400, CODES.UPLOAD_INVALID, 'The file is not a valid JPG, PNG or WebP image');
  }

  const file = await PortfolioFile.create({
    owner: userId,
    kind,
    r2Key: key,
    url: storage.publicUrl(key),
    mimeType: contentType,
    sizeBytes: size,
    width,
    height,
    caption: caption || undefined,
  });

  const service = kind === 'logo' ? employer : worker;
  try {
    if (kind === 'logo') await employer.attachLogo(userId, file);
    else await worker.attachFile(userId, file);
  } catch (err) {
    await file.softDelete();
    await storage.removeQuietly(key);
    throw err;
  }
  return { file: worker.fileDto(file.toObject({ transform: false })), profile: await service.getProfile(userId) };
}

async function receiveLocal(token, contentType, body) {
  const result = readToken(token, env.uploadSecret);
  if (!result.ok) throw new AppError(403, CODES.UPLOAD_EXPIRED, 'Upload link is not valid or has expired');
  const { k: key, ct, sz } = result.payload;
  if ((contentType || '').split(';')[0].trim().toLowerCase() !== ct) throw new AppError(400, CODES.UPLOAD_INVALID, 'Content-Type does not match the upload link');
  if (!Buffer.isBuffer(body) || body.length !== sz) throw new AppError(400, CODES.UPLOAD_INVALID, 'File size does not match the upload link');
  await storage.writeLocal(key, body);
}

module.exports = { presign, confirm, receiveLocal };
