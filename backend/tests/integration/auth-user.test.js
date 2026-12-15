const express = require('express');
const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { uniqueMobile, cookieFrom, lastOtp, loginUser } = require('../helpers/auth');
const { User, OtpVerification, Session } = require('../../src/models');
const { authUser, optionalUser, requireRole } = require('../../src/middlewares/auth');
const errorHandler = require('../../src/middlewares/error-handler');

let app;

beforeAll(async () => {
  await startDb();
  app = createApp();
});

afterAll(stopDb);

const requestOtp = (mobile) => request(app).post('/api/v1/auth/otp/request').send({ mobile });
const verifyOtp = (body) => request(app).post('/api/v1/auth/otp/verify').send(body);

describe('POST /auth/otp/request', () => {
  it('accepts a 10-digit number, stores only a hash and returns a dev OTP', async () => {
    const res = await requestOtp('98250 11111');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({ mobile: '+9198•••••111', expiresInSec: 300, resendInSec: 60, devOtp: expect.stringMatching(/^\d{6}$/) });

    const stored = await OtpVerification.findOne({ mobile: '+919825011111' }).select('+otpHash').lean();
    expect(stored.otpHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.otpHash).not.toContain(res.body.data.devOtp);
  });

  it('rejects bad numbers and unknown fields', async () => {
    const bad = await requestOtp('12345');
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0]).toMatchObject({ field: 'mobile', message: 'Enter a valid 10-digit mobile number' });

    const extra = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9825011112', role: 'admin' });
    expect(extra.status).toBe(400);
  });

  it('makes the user wait before a resend', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    const again = await requestOtp(mobile);
    expect(again.status).toBe(429);
    expect(again.body.error.code).toBe('OTP_COOLDOWN');
    expect(again.body.error.details.retryAfterSec).toBeGreaterThan(0);
  });

  it('caps OTPs per number per hour', async () => {
    const mobile = uniqueMobile();
    const old = new Date(Date.now() - 10 * 60 * 1000);
    await OtpVerification.insertMany(
      Array.from({ length: 5 }, () => ({ mobile, purpose: 'login', otpHash: 'x', expiresAt: old, createdAt: old })),
    );
    const res = await requestOtp(mobile);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_LIMIT');
  });

  it('a new OTP cancels the previous one', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    const first = lastOtp(mobile);
    await OtpVerification.collection.updateMany({ mobile }, { $set: { createdAt: new Date(Date.now() - 61 * 1000) } });
    await requestOtp(mobile).expect(200);
    const second = lastOtp(mobile);
    if (first !== second) {
      const res = await verifyOtp({ mobile, otp: first, role: 'worker' });
      expect(res.body.error.code).toBe('OTP_INVALID');
    }
    const ok = await verifyOtp({ mobile, otp: second, role: 'worker' });
    expect(ok.status).toBe(201);
  });
});

describe('POST /auth/otp/verify', () => {
  it('asks a new number to choose a role without burning the OTP', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    const otp = lastOtp(mobile);

    const noRole = await verifyOtp({ mobile, otp });
    expect(noRole.status).toBe(400);
    expect(noRole.body.error).toMatchObject({ code: 'ROLE_REQUIRED', details: { roles: ['worker', 'employer'] } });
    expect(await User.exists({ mobile })).toBeNull();

    const res = await verifyOtp({ mobile, otp, role: 'employer', preferredLanguage: 'gu' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 900,
      isNewUser: true,
      user: { mobile, role: 'employer', isVerified: true, preferredLanguage: 'gu', status: 'active' },
    });
    expect(res.body.data.accessToken.split('.')).toHaveLength(3);

    const cookie = cookieFrom(res, 'ej_rt');
    expect(cookie.raw).toMatch(/HttpOnly/);
    expect(cookie.raw).toMatch(/Path=\/api\/v1\/auth/);
    expect(cookie.raw).toMatch(/SameSite=Lax/);
    expect(await Session.countDocuments({ subjectType: 'user' })).toBeGreaterThan(0);
  });

  it('an OTP works only once', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    const otp = lastOtp(mobile);
    await verifyOtp({ mobile, otp, role: 'worker' }).expect(201);
    const again = await verifyOtp({ mobile, otp });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('OTP_EXPIRED');
  });

  it('counts wrong attempts and locks the OTP after 5', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    const otp = lastOtp(mobile);
    const wrong = otp === '000000' ? '111111' : '000000';

    const first = await verifyOtp({ mobile, otp: wrong, role: 'worker' });
    expect(first.status).toBe(400);
    expect(first.body.error).toMatchObject({ code: 'OTP_INVALID', details: { attemptsLeft: 4 } });

    for (let i = 0; i < 3; i += 1) await verifyOtp({ mobile, otp: wrong, role: 'worker' });
    const fifth = await verifyOtp({ mobile, otp: wrong, role: 'worker' });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe('OTP_TOO_MANY_ATTEMPTS');

    const right = await verifyOtp({ mobile, otp, role: 'worker' });
    expect(right.status).toBe(429);
  });

  it('rejects an expired OTP', async () => {
    const mobile = uniqueMobile();
    await requestOtp(mobile).expect(200);
    await OtpVerification.updateMany({ mobile }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await verifyOtp({ mobile, otp: lastOtp(mobile), role: 'worker' });
    expect(res.body.error.code).toBe('OTP_EXPIRED');
  });

  it('logs an existing user in and ignores a different role', async () => {
    const { mobile } = await loginUser(app, { role: 'worker' });
    await OtpVerification.deleteMany({ mobile });
    await requestOtp(mobile).expect(200);
    const res = await verifyOtp({ mobile, otp: lastOtp(mobile), role: 'employer' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ isNewUser: false, user: { role: 'worker' } });
  });

  it('refuses a blocked user', async () => {
    const { mobile } = await loginUser(app);
    await User.updateOne({ mobile }, { $set: { status: 'blocked' } });
    await OtpVerification.deleteMany({ mobile });
    await requestOtp(mobile).expect(200);
    const res = await verifyOtp({ mobile, otp: lastOtp(mobile) });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_BLOCKED');
  });
});

describe('GET/PATCH /auth/me', () => {
  it('needs a valid bearer token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer nope')).status).toBe(401);
  });

  it('returns the user with profile flags and updates language', async () => {
    const { accessToken, mobile } = await loginUser(app);
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ user: { mobile, role: 'worker' }, profiles: { worker: false, employer: false, designer: false } });

    const patched = await request(app).patch('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`).send({ preferredLanguage: 'hi' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.user.preferredLanguage).toBe('hi');

    const roleChange = await request(app).patch('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`).send({ role: 'employer' });
    expect(roleChange.status).toBe(400);
  });

  it('blocks a user immediately, even with a valid token', async () => {
    const { accessToken, mobile } = await loginUser(app);
    await User.updateOne({ mobile }, { $set: { status: 'blocked' } });
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_BLOCKED');
  });
});

describe('refresh and logout', () => {
  const refresh = (cookiePair) => {
    const req = request(app).post('/api/v1/auth/refresh');
    return cookiePair ? req.set('Cookie', cookiePair) : req;
  };

  it('rotates the refresh token', async () => {
    const { cookie } = await loginUser(app);
    const res = await refresh(cookie.pair);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    const next = cookieFrom(res, 'ej_rt');
    expect(next.value).not.toBe(cookie.value);
    expect((await refresh(next.pair)).status).toBe(200);
  });

  it('without a cookie says the session expired', async () => {
    const res = await refresh();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('a quick double refresh (two tabs) does not log the user out', async () => {
    const { cookie } = await loginUser(app);
    const first = await refresh(cookie.pair);
    const second = await refresh(cookie.pair);
    expect(second.status).toBe(401);
    expect((await refresh(cookieFrom(first, 'ej_rt').pair)).status).toBe(200);
  });

  it('reusing an old refresh token revokes the whole family', async () => {
    const { cookie } = await loginUser(app);
    const first = await refresh(cookie.pair);
    const newer = cookieFrom(first, 'ej_rt');
    await Session.updateMany({ revokedReason: 'rotated' }, { $set: { revokedAt: new Date(Date.now() - 60 * 1000) } });

    expect((await refresh(cookie.pair)).status).toBe(401);
    expect((await refresh(newer.pair)).status).toBe(401);
  });

  it('refuses refresh from an untrusted origin', async () => {
    const { cookie } = await loginUser(app);
    const res = await refresh(cookie.pair).set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNTRUSTED_ORIGIN');
    expect((await refresh(cookie.pair).set('Origin', 'http://localhost:3000')).status).toBe(200);
  });

  it('logout revokes the session and clears the cookie', async () => {
    const { cookie } = await loginUser(app);
    const res = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie.pair);
    expect(res.status).toBe(200);
    expect(cookieFrom(res, 'ej_rt').raw).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await refresh(cookie.pair)).status).toBe(401);
  });

  it('logout-all ends every session of the user', async () => {
    const mobile = uniqueMobile();
    const a = await loginUser(app, { mobile });
    await OtpVerification.deleteMany({ mobile });
    const b = await loginUser(app, { mobile });
    const res = await request(app).post('/api/v1/auth/logout-all').set('Authorization', `Bearer ${b.accessToken}`);
    expect(res.body.data.sessions).toBe(2);
    expect((await refresh(a.cookie.pair)).status).toBe(401);
    expect((await refresh(b.cookie.pair)).status).toBe(401);
  });
});

describe('role guards', () => {
  const guarded = express();
  guarded.get('/employer-only', authUser, requireRole('employer'), (req, res) => res.json({ ok: req.user.role }));
  guarded.get('/public', optionalUser, (req, res) => res.json({ user: req.user ? req.user.role : null }));
  guarded.use(errorHandler);

  it('lets only the right role through', async () => {
    const worker = await loginUser(app, { role: 'worker' });
    const employer = await loginUser(app, { role: 'employer' });
    expect((await request(guarded).get('/employer-only')).status).toBe(401);
    expect((await request(guarded).get('/employer-only').set('Authorization', `Bearer ${worker.accessToken}`)).status).toBe(403);
    const ok = await request(guarded).get('/employer-only').set('Authorization', `Bearer ${employer.accessToken}`);
    expect(ok.body).toEqual({ ok: 'employer' });
  });

  it('optionalUser works with and without a token', async () => {
    const worker = await loginUser(app);
    expect((await request(guarded).get('/public')).body).toEqual({ user: null });
    expect((await request(guarded).get('/public').set('Authorization', `Bearer ${worker.accessToken}`)).body).toEqual({ user: 'worker' });
  });
});
