const request = require('supertest');
const { outbox } = require('../../src/services/sms.service');

let seq = 0;

function uniqueMobile() {
  seq += 1;
  return `+9190000${String(10000 + seq).slice(-5)}`;
}

function cookieFrom(res, name) {
  const header = (res.headers['set-cookie'] || []).find((c) => c.startsWith(`${name}=`));
  if (!header) return null;
  return { raw: header, pair: header.split(';')[0], value: decodeURIComponent(header.split(';')[0].slice(name.length + 1)) };
}

function lastOtp(mobile) {
  const sent = outbox.filter((m) => m.mobile === mobile);
  return sent.length ? sent[sent.length - 1].code : null;
}

async function loginUser(app, { mobile = uniqueMobile(), role = 'worker' } = {}) {
  await request(app).post('/api/v1/auth/otp/request').send({ mobile }).expect(200);
  const res = await request(app).post('/api/v1/auth/otp/verify').send({ mobile, otp: lastOtp(mobile), role });
  if (res.status >= 300) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { mobile, res, accessToken: res.body.data.accessToken, user: res.body.data.user, cookie: cookieFrom(res, 'ej_rt') };
}

module.exports = { uniqueMobile, cookieFrom, lastOtp, loginUser };
