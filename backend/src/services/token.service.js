const jwt = require('jsonwebtoken');
const env = require('../config/env');
const logger = require('../config/logger');
const { Session } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { randomToken, sha256 } = require('../utils/crypto');

const ISSUER = 'embroidery-jobs-api';
const ROTATION_GRACE_MS = 30 * 1000;

const KINDS = {
  user: {
    audience: 'user',
    model: 'User',
    cookie: 'ej_rt',
    cookiePath: '/api/v1/auth',
    ttlMs: () => env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  },
  admin: {
    audience: 'admin',
    model: 'AdminUser',
    cookie: 'ej_art',
    cookiePath: '/api/v1/admin/auth',
    ttlMs: () => env.ADMIN_REFRESH_TTL_HOURS * 60 * 60 * 1000,
  },
};

function signAccessToken(kind, { subjectId, role, sessionId }) {
  const token = jwt.sign({ role, sid: String(sessionId) }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(subjectId),
    audience: KINDS[kind].audience,
    issuer: ISSUER,
    expiresIn: env.JWT_ACCESS_TTL_MIN * 60,
  });
  return { accessToken: token, tokenType: 'Bearer', expiresIn: env.JWT_ACCESS_TTL_MIN * 60 };
}

function verifyAccessToken(kind, token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], audience: KINDS[kind].audience, issuer: ISSUER });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw new AppError(401, CODES.TOKEN_EXPIRED, 'Your session token has expired');
    throw AppError.unauthenticated('Invalid session token');
  }
}

function requestMeta(req) {
  return { ip: req.ip, userAgent: (req.get('user-agent') || '').slice(0, 300) };
}

async function createSession(kind, subjectId, req, family = randomToken(16)) {
  const refreshToken = randomToken(32);
  const session = await Session.create({
    subjectType: kind,
    subject: subjectId,
    subjectModel: KINDS[kind].model,
    refreshTokenHash: sha256(refreshToken),
    family,
    ...requestMeta(req),
    expiresAt: new Date(Date.now() + KINDS[kind].ttlMs()),
  });
  return { session, refreshToken };
}

async function rotateSession(kind, refreshToken, req) {
  if (!refreshToken) throw new AppError(401, CODES.SESSION_EXPIRED, 'Please log in again');
  const hash = sha256(refreshToken);
  const now = new Date();

  const current = await Session.findOneAndUpdate(
    { refreshTokenHash: hash, subjectType: kind, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now, revokedReason: 'rotated' } },
  ).lean();

  if (!current) {
    const old = await Session.findOne({ refreshTokenHash: hash, subjectType: kind }).lean();
    if (old && old.revokedReason === 'rotated' && now - old.revokedAt > ROTATION_GRACE_MS) {
      await revokeFamily(old.family, 'reuse');
      logger.warn({ subject: String(old.subject), kind }, 'Refresh token reuse detected, session family revoked');
    }
    throw new AppError(401, CODES.SESSION_EXPIRED, 'Please log in again');
  }

  const next = await createSession(kind, current.subject, req, current.family);
  return { subjectId: current.subject, ...next };
}

async function revokeByToken(kind, refreshToken, reason = 'logout') {
  if (!refreshToken) return;
  await Session.updateOne(
    { refreshTokenHash: sha256(refreshToken), subjectType: kind, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}

function revokeFamily(family, reason) {
  return Session.updateMany({ family, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: reason } });
}

function revokeAllForSubject(kind, subjectId, reason = 'logout-all', exceptSessionId) {
  const filter = { subjectType: kind, subject: subjectId, revokedAt: null };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  return Session.updateMany(filter, { $set: { revokedAt: new Date(), revokedReason: reason } });
}

async function isSessionActive(sessionId) {
  return Boolean(await Session.exists({ _id: sessionId, revokedAt: null, expiresAt: { $gt: new Date() } }));
}

function cookieOptions(kind) {
  return {
    httpOnly: true,
    secure: env.isProduction || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    path: KINDS[kind].cookiePath,
    domain: env.COOKIE_DOMAIN || undefined,
  };
}

function setRefreshCookie(res, kind, refreshToken) {
  res.cookie(KINDS[kind].cookie, refreshToken, { ...cookieOptions(kind), maxAge: KINDS[kind].ttlMs() });
}

function clearRefreshCookie(res, kind) {
  res.clearCookie(KINDS[kind].cookie, cookieOptions(kind));
}

module.exports = {
  KINDS,
  signAccessToken,
  verifyAccessToken,
  createSession,
  rotateSession,
  revokeByToken,
  revokeFamily,
  revokeAllForSubject,
  isSessionActive,
  setRefreshCookie,
  clearRefreshCookie,
};
