const env = require('../config/env');
const { ok } = require('../utils/api-response');
const { maskMobile } = require('../utils/mobile');
const { getCookie } = require('../utils/cookies');
const authService = require('../services/auth.service');
const tokens = require('../services/token.service');

const KIND = 'user';

function sessionBody({ user, isNewUser, accessToken, tokenType, expiresIn }) {
  const body = { accessToken, tokenType, expiresIn, user };
  if (isNewUser !== undefined) body.isNewUser = isNewUser;
  return body;
}

async function requestOtp(req, res) {
  const { mobile } = req.validated.body;
  const result = await authService.startLogin({ mobile }, req);
  const data = { mobile: maskMobile(mobile), expiresInSec: result.expiresInSec, resendInSec: result.resendInSec };
  if (env.SMS_PROVIDER === 'console' && !env.isProduction) data.devOtp = result.code;
  return ok(res, data);
}

async function verifyOtp(req, res) {
  const result = await authService.completeLogin(req.validated.body, req);
  tokens.setRefreshCookie(res, KIND, result.refreshToken);
  return ok(res, sessionBody(result), undefined, result.isNewUser ? 201 : 200);
}

async function refresh(req, res) {
  try {
    const result = await authService.refresh(getCookie(req, tokens.KINDS[KIND].cookie), req);
    tokens.setRefreshCookie(res, KIND, result.refreshToken);
    return ok(res, sessionBody(result));
  } catch (err) {
    tokens.clearRefreshCookie(res, KIND);
    throw err;
  }
}

async function logout(req, res) {
  await tokens.revokeByToken(KIND, getCookie(req, tokens.KINDS[KIND].cookie));
  tokens.clearRefreshCookie(res, KIND);
  return ok(res, { loggedOut: true });
}

async function logoutAll(req, res) {
  const result = await tokens.revokeAllForSubject(KIND, req.user.id, 'logout-all');
  tokens.clearRefreshCookie(res, KIND);
  return ok(res, { loggedOut: true, sessions: result.modifiedCount });
}

async function me(req, res) {
  return ok(res, await authService.getMe(req.user.id));
}

async function updateMe(req, res) {
  return ok(res, { user: await authService.updateMe(req.user.id, req.validated.body) });
}

module.exports = { requestOtp, verifyOtp, refresh, logout, logoutAll, me, updateMe };
