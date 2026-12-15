const { ok } = require('../utils/api-response');
const { getCookie } = require('../utils/cookies');
const adminAuth = require('../services/admin-auth.service');
const tokens = require('../services/token.service');

const KIND = 'admin';

function sessionBody({ admin, accessToken, tokenType, expiresIn }) {
  return { accessToken, tokenType, expiresIn, admin };
}

async function login(req, res) {
  const result = await adminAuth.login(req.validated.body, req);
  tokens.setRefreshCookie(res, KIND, result.refreshToken);
  return ok(res, sessionBody(result));
}

async function refresh(req, res) {
  try {
    const result = await adminAuth.refresh(getCookie(req, tokens.KINDS[KIND].cookie), req);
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

async function me(req, res) {
  return ok(res, { admin: req.admin });
}

async function changePassword(req, res) {
  const access = await adminAuth.changePassword(req.admin.id, req.auth.sessionId, req.validated.body, req);
  return ok(res, { passwordChanged: true, ...access });
}

module.exports = { login, refresh, logout, me, changePassword };
