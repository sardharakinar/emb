const express = require('express');
const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { cookieFrom, loginUser } = require('../helpers/auth');
const { AdminUser, AuditLog } = require('../../src/models');
const { createAdmin } = require('../../src/services/admin-auth.service');
const { authAdmin, requirePermission } = require('../../src/middlewares/auth');
const errorHandler = require('../../src/middlewares/error-handler');

const PASSWORD = 'Embroidery2026';
let app;
let n = 0;

async function newAdmin(role = 'super-admin') {
  n += 1;
  return createAdmin({ name: `Admin ${n}`, email: `admin${n}@example.com`, password: PASSWORD, role });
}

const login = (email, password = PASSWORD) => request(app).post('/api/v1/admin/auth/login').send({ email, password });

beforeAll(async () => {
  await startDb();
  app = createApp();
});

afterAll(stopDb);

describe('POST /admin/auth/login', () => {
  it('logs in with email and password and sets the admin cookie', async () => {
    const admin = await newAdmin();
    const res = await login(admin.email.toUpperCase());
    expect(res.status).toBe(200);
    expect(res.body.data.admin).toMatchObject({ email: admin.email, role: 'super-admin' });
    expect(res.body.data.admin.permissions).toContain('admins.manage');
    expect(res.body.data.admin).not.toHaveProperty('passwordHash');
    const cookie = cookieFrom(res, 'ej_art');
    expect(cookie.raw).toMatch(/HttpOnly/);
    expect(cookie.raw).toMatch(/Path=\/api\/v1\/admin\/auth/);
    expect(await AuditLog.exists({ actor: admin.id, action: 'admin.login' })).toBeTruthy();
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const admin = await newAdmin();
    const wrong = await login(admin.email, 'Wrong-password-1');
    const unknown = await login('nobody@example.com');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('locks the account for 15 minutes after 5 wrong passwords', async () => {
    const admin = await newAdmin();
    for (let i = 0; i < 5; i += 1) await login(admin.email, 'Wrong-password-1').expect(401);
    const res = await login(admin.email);
    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
    expect(res.body.error.details.retryAfterSec).toBeGreaterThan(800);

    await AdminUser.updateOne({ _id: admin.id }, { $set: { lockedUntil: new Date(Date.now() - 1000) } });
    expect((await login(admin.email)).status).toBe(200);
  });

  it('refuses a disabled admin', async () => {
    const admin = await newAdmin();
    await AdminUser.updateOne({ _id: admin.id }, { $set: { status: 'blocked' } });
    expect((await login(admin.email)).status).toBe(403);
  });
});

describe('admin session', () => {
  it('/me needs an admin token; a user token is not accepted', async () => {
    const admin = await newAdmin('support');
    const { body } = await login(admin.email);
    const me = await request(app).get('/api/v1/admin/auth/me').set('Authorization', `Bearer ${body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.admin.permissions).toEqual(['dashboard.view', 'users.view', 'jobs.view', 'designers.view', 'reports.view']);

    const user = await loginUser(app);
    expect((await request(app).get('/api/v1/admin/auth/me').set('Authorization', `Bearer ${user.accessToken}`)).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${body.data.accessToken}`)).status).toBe(401);
  });

  it('logout makes the access token stop working straight away', async () => {
    const admin = await newAdmin();
    const res = await login(admin.email);
    const token = res.body.data.accessToken;
    await request(app).post('/api/v1/admin/auth/logout').set('Cookie', cookieFrom(res, 'ej_art').pair).expect(200);
    const me = await request(app).get('/api/v1/admin/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('refresh rotates the admin cookie', async () => {
    const admin = await newAdmin();
    const res = await login(admin.email);
    const refreshed = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', cookieFrom(res, 'ej_art').pair);
    expect(refreshed.status).toBe(200);
    expect(cookieFrom(refreshed, 'ej_art').value).not.toBe(cookieFrom(res, 'ej_art').value);
    const userCookie = await request(app).post('/api/v1/auth/refresh').set('Cookie', `ej_rt=${cookieFrom(res, 'ej_art').value}`);
    expect(userCookie.status).toBe(401);
  });

  it('change-password checks input and ends other sessions', async () => {
    const admin = await newAdmin();
    const laptop = await login(admin.email);
    const phone = await login(admin.email);
    const auth = { Authorization: `Bearer ${laptop.body.data.accessToken}` };

    const wrong = await request(app).post('/api/v1/admin/auth/change-password').set(auth).send({ currentPassword: 'nope', newPassword: 'NewPassword2027' });
    expect(wrong.status).toBe(400);
    const weak = await request(app).post('/api/v1/admin/auth/change-password').set(auth).send({ currentPassword: PASSWORD, newPassword: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const done = await request(app).post('/api/v1/admin/auth/change-password').set(auth).send({ currentPassword: PASSWORD, newPassword: 'NewPassword2027' });
    expect(done.status).toBe(200);
    expect(done.body.data.passwordChanged).toBe(true);

    const phoneRefresh = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', cookieFrom(phone, 'ej_art').pair);
    expect(phoneRefresh.status).toBe(401);
    const laptopRefresh = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', cookieFrom(laptop, 'ej_art').pair);
    expect(laptopRefresh.status).toBe(200);
    expect((await login(admin.email)).status).toBe(401);
    expect((await login(admin.email, 'NewPassword2027')).status).toBe(200);
  });
});

describe('permission guard', () => {
  const guarded = express();
  guarded.get('/admins', authAdmin, requirePermission('admins.manage'), (req, res) => res.json({ ok: true }));
  guarded.get('/reports', authAdmin, requirePermission('reports.view'), (req, res) => res.json({ ok: true }));
  guarded.use(errorHandler);

  it('checks permissions on the server, by role', async () => {
    const moderator = await newAdmin('moderator');
    const { body } = await login(moderator.email);
    const auth = `Bearer ${body.data.accessToken}`;
    expect((await request(guarded).get('/reports').set('Authorization', auth)).status).toBe(200);
    const denied = await request(guarded).get('/admins').set('Authorization', auth);
    expect(denied.status).toBe(403);
    expect(denied.body.error.message).toMatch(/admins\.manage/);
  });

  it('extra permissions granted to an admin are honoured', async () => {
    const support = await newAdmin('support');
    await AdminUser.updateOne({ _id: support.id }, { $set: { permissions: ['admins.manage'] } });
    const { body } = await login(support.email);
    expect((await request(guarded).get('/admins').set('Authorization', `Bearer ${body.data.accessToken}`)).status).toBe(200);
  });
});
