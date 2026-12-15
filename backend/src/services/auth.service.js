const { User, WorkerProfile, EmployerProfile, DesignerProfile } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { USER_ROLES, USER_STATUS } = require('../constants');
const { requestOtp, checkOtp } = require('./otp.service');
const tokens = require('./token.service');
const notifyService = require('./notify');

const PURPOSE = 'login';

function blockedError() {
  return new AppError(403, CODES.ACCOUNT_BLOCKED, 'This account has been blocked. Please contact support.');
}

function startLogin({ mobile }, req) {
  return requestOtp({ mobile, purpose: PURPOSE, ip: req.ip });
}

async function findOrCreateUser({ mobile, role, preferredLanguage }) {
  try {
    const user = await User.create({ mobile, role, preferredLanguage, isVerified: true });
    return { user, isNewUser: true };
  } catch (err) {
    if (err && err.code === 11000) return { user: await User.findOne({ mobile }), isNewUser: false };
    throw err;
  }
}

async function completeLogin({ mobile, otp, role, preferredLanguage }, req) {
  const check = await checkOtp({ mobile, purpose: PURPOSE, code: otp });

  let user = await User.findOne({ mobile });
  let isNewUser = false;

  if (!user) {
    if (!role) {
      await check.keep();
      throw new AppError(400, CODES.ROLE_REQUIRED, 'New number: please choose whether you are looking for work or hiring', {
        roles: Object.values(USER_ROLES),
      });
    }
    await check.consume();
    ({ user, isNewUser } = await findOrCreateUser({ mobile, role, preferredLanguage }));
  } else {
    await check.consume();
  }

  if (user.status === USER_STATUS.BLOCKED) throw blockedError();

  user.lastLoginAt = new Date();
  user.isVerified = true;
  await user.save();

  const { session, refreshToken } = await tokens.createSession('user', user._id, req);
  const access = tokens.signAccessToken('user', { subjectId: user._id, role: user.role, sessionId: session._id });
  return { user, isNewUser, refreshToken, ...access };
}

async function refresh(refreshToken, req) {
  const rotated = await tokens.rotateSession('user', refreshToken, req);
  const user = await User.findById(rotated.subjectId);
  if (!user || user.status === USER_STATUS.BLOCKED) {
    await tokens.revokeFamily(rotated.session.family, 'blocked');
    if (user) throw blockedError();
    throw new AppError(401, CODES.SESSION_EXPIRED, 'Please log in again');
  }
  const access = tokens.signAccessToken('user', { subjectId: user._id, role: user.role, sessionId: rotated.session._id });
  return { user, refreshToken: rotated.refreshToken, ...access };
}

async function profileFlags(userId) {
  const [worker, employer, designer] = await Promise.all([
    WorkerProfile.exists({ user: userId }),
    EmployerProfile.exists({ user: userId }),
    DesignerProfile.exists({ user: userId }),
  ]);
  return { worker: Boolean(worker), employer: Boolean(employer), designer: Boolean(designer) };
}

async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthenticated('Account not found');
  return { user, profiles: await profileFlags(user._id), notifyChannels: notifyService.available() };
}

async function updateMe(userId, { notifyBy, ...changes }) {
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthenticated('Account not found');
  user.set(changes);
  for (const [channel, on] of Object.entries(notifyBy || {})) user.set(`notifyBy.${channel}`, on);
  await user.save();
  return user;
}

module.exports = { startLogin, completeLogin, refresh, getMe, updateMe };
