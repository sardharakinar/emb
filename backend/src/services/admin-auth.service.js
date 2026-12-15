const { AdminUser, AuditLog } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { USER_STATUS } = require('../constants');
const { effectivePermissions } = require('../constants/permissions');
const { hashPassword, verifyPassword, passwordProblems, DUMMY_HASH } = require('../utils/password');
const tokens = require('./token.service');

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

function toPublicAdmin(admin) {
  return {
    id: String(admin._id),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    permissions: effectivePermissions(admin),
    status: admin.status,
    lastLoginAt: admin.lastLoginAt || null,
  };
}

function invalidCredentials() {
  return new AppError(401, CODES.INVALID_CREDENTIALS, 'Email or password is not correct');
}

function audit(actor, action, req, extra = {}) {
  return AuditLog.create({ actor, action, entity: 'AdminUser', entityId: actor, ip: req.ip, ...extra });
}

async function login({ email, password }, req) {
  const admin = await AdminUser.findOne({ email }).select('+passwordHash');
  if (!admin) {
    await verifyPassword(password, DUMMY_HASH);
    throw invalidCredentials();
  }

  const now = new Date();
  if (admin.lockedUntil && admin.lockedUntil > now) {
    const retryAfterSec = Math.ceil((admin.lockedUntil - now) / 1000);
    throw new AppError(423, CODES.ACCOUNT_LOCKED, `Too many wrong passwords. Try again in ${Math.ceil(retryAfterSec / 60)} minutes.`, { retryAfterSec });
  }

  const valid = await verifyPassword(password, admin.passwordHash);
  if (!valid) {
    const updated = await AdminUser.findOneAndUpdate({ _id: admin._id }, { $inc: { failedLoginCount: 1 } }, { new: true });
    if (updated.failedLoginCount >= MAX_FAILED) {
      await AdminUser.updateOne(
        { _id: admin._id },
        { $set: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60 * 1000) } },
      );
      await audit(admin._id, 'admin.locked', req);
    }
    throw invalidCredentials();
  }

  if (admin.status === USER_STATUS.BLOCKED) {
    throw new AppError(403, CODES.ACCOUNT_BLOCKED, 'This admin account is disabled');
  }

  await AdminUser.updateOne({ _id: admin._id }, { $set: { failedLoginCount: 0, lastLoginAt: now }, $unset: { lockedUntil: 1 } });
  admin.lastLoginAt = now;

  const { session, refreshToken } = await tokens.createSession('admin', admin._id, req);
  const access = tokens.signAccessToken('admin', { subjectId: admin._id, role: admin.role, sessionId: session._id });
  await audit(admin._id, 'admin.login', req);
  return { admin: toPublicAdmin(admin), refreshToken, ...access };
}

async function refresh(refreshToken, req) {
  const rotated = await tokens.rotateSession('admin', refreshToken, req);
  const admin = await AdminUser.findById(rotated.subjectId);
  if (!admin || admin.status === USER_STATUS.BLOCKED) {
    await tokens.revokeFamily(rotated.session.family, 'blocked');
    throw new AppError(401, CODES.SESSION_EXPIRED, 'Please log in again');
  }
  const access = tokens.signAccessToken('admin', { subjectId: admin._id, role: admin.role, sessionId: rotated.session._id });
  return { admin: toPublicAdmin(admin), refreshToken: rotated.refreshToken, ...access };
}

async function changePassword(adminId, sessionId, { currentPassword, newPassword }, req) {
  const admin = await AdminUser.findById(adminId).select('+passwordHash');
  if (!admin) throw AppError.unauthenticated();
  if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
    throw new AppError(400, CODES.INVALID_CREDENTIALS, 'Current password is not correct');
  }
  if (currentPassword === newPassword) throw AppError.badRequest('New password must be different from the current one');

  admin.passwordHash = await hashPassword(newPassword);
  admin.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  await admin.save();
  await tokens.revokeAllForSubject('admin', admin._id, 'password-change', sessionId);
  await audit(admin._id, 'admin.password-change', req);

  return tokens.signAccessToken('admin', { subjectId: admin._id, role: admin.role, sessionId });
}

async function createAdmin({ name, email, password, role }) {
  const problems = passwordProblems(password);
  if (problems.length) throw AppError.validation(problems.map((message) => ({ field: 'password', message: `needs ${message}` })));
  const admin = await AdminUser.create({ name, email, role, passwordHash: await hashPassword(password) });
  return toPublicAdmin(admin);
}

module.exports = { login, refresh, changePassword, createAdmin, toPublicAdmin };
