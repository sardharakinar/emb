const { User, AdminUser } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { USER_STATUS } = require('../constants');
const { effectivePermissions } = require('../constants/permissions');
const tokens = require('../services/token.service');

function bearerToken(req) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

async function loadUser(req, token) {
  const payload = tokens.verifyAccessToken('user', token);
  const user = await User.findById(payload.sub).lean();
  if (!user) throw AppError.unauthenticated('Account not found');
  if (user.status === USER_STATUS.BLOCKED) {
    throw new AppError(403, CODES.ACCOUNT_BLOCKED, 'This account has been blocked. Please contact support.');
  }
  req.user = { id: String(user._id), role: user.role, mobile: user.mobile, preferredLanguage: user.preferredLanguage };
  req.auth = { kind: 'user', sessionId: payload.sid };
}

async function authUser(req, res, next) {
  const token = bearerToken(req);
  if (!token) throw AppError.unauthenticated();
  await loadUser(req, token);
  next();
}

async function optionalUser(req, res, next) {
  const token = bearerToken(req);
  if (token) await loadUser(req, token);
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw AppError.unauthenticated();
    if (!roles.includes(req.user.role)) throw AppError.forbidden(`Only ${roles.join(' or ')} accounts can do this`);
    next();
  };
}

async function authAdmin(req, res, next) {
  const token = bearerToken(req);
  if (!token) throw AppError.unauthenticated();
  const payload = tokens.verifyAccessToken('admin', token);

  const [admin, active] = await Promise.all([
    AdminUser.findById(payload.sub).lean(),
    tokens.isSessionActive(payload.sid),
  ]);
  if (!admin || !active) throw new AppError(401, CODES.SESSION_EXPIRED, 'Please log in again');
  if (admin.status === USER_STATUS.BLOCKED) throw new AppError(403, CODES.ACCOUNT_BLOCKED, 'This admin account is disabled');
  if (admin.passwordChangedAt && payload.iat * 1000 < admin.passwordChangedAt.getTime()) {
    throw new AppError(401, CODES.SESSION_EXPIRED, 'Password was changed. Please log in again');
  }

  req.admin = {
    id: String(admin._id),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    permissions: effectivePermissions(admin),
  };
  req.auth = { kind: 'admin', sessionId: payload.sid };
  next();
}

function requirePermission(...needed) {
  return (req, res, next) => {
    if (!req.admin) throw AppError.unauthenticated();
    const missing = needed.filter((p) => !req.admin.permissions.includes(p));
    if (missing.length) throw AppError.forbidden(`Missing permission: ${missing.join(', ')}`);
    next();
  };
}

module.exports = { authUser, optionalUser, requireRole, authAdmin, requirePermission, bearerToken };
