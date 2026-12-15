const crypto = require('node:crypto');
const { safeEqual } = require('./crypto');

function signature(secret, body) {
  return crypto.createHmac('sha256', secret).update(body).digest('base64url');
}

function signToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${signature(secret, body)}`;
}

function readToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2000) return { ok: false, reason: 'invalid' };
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, signature(secret, body))) return { ok: false, reason: 'invalid' };
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (typeof payload.e !== 'number' || payload.e < now) return { ok: false, reason: 'expired', payload };
  return { ok: true, payload };
}

module.exports = { signToken, readToken };
