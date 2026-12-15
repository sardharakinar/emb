const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { createAdmin } = require('../../src/services/admin-auth.service');
const { ROLE_PERMISSIONS } = require('../../src/constants/permissions');

const ROUTES_DIR = path.join(__dirname, '..', '..', 'src', 'routes');
const FAKE_ID = '64b0c0ffee0000000000abcd';
const PASSWORD = 'Matrix2026pass';

function routesIn(file, pattern) {
  const source = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
  return [...source.matchAll(pattern)].map((m) => ({ method: m[1], path: m[2].replace(/:\w+/g, FAKE_ID), guard: m[3] }));
}

const USER_ROUTE = /router\.(get|post|put|patch|delete)\('([^']+)',[^\n]*?\b(worker|employer|uploader|authUser)\b/g;
const ADMIN_ROUTE = /router\.(get|post|put|patch|delete)\('([^']+)', can\('([^']+)'\)/g;

const userRoutes = [
  ...routesIn('worker.routes.js', USER_ROUTE),
  ...routesIn('employer.routes.js', USER_ROUTE),
  ...routesIn('account.routes.js', USER_ROUTE),
];
const adminRoutes = routesIn('admin.routes.js', ADMIN_ROUTE);

const allowed = { worker: ['worker'], employer: ['employer'], uploader: ['worker', 'employer'], authUser: ['worker', 'employer'] };

let app;
const tokens = {};

const call = (route, token) => {
  const req = request(app)[route.method](`/api/v1${route.path}`);
  if (token) req.set('Authorization', `Bearer ${token}`);
  return ['post', 'put', 'patch'].includes(route.method) ? req.send({}) : req;
};

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
  tokens.worker = (await loginUser(app, { role: 'worker' })).accessToken;
  tokens.employer = (await loginUser(app, { role: 'employer' })).accessToken;
  for (const role of ['super-admin', 'moderator', 'support']) {
    const admin = await createAdmin({ name: `${role} matrix`, email: `${role}-matrix@example.com`, password: PASSWORD, role });
    const res = await request(app).post('/api/v1/admin/auth/login').send({ email: admin.email, password: PASSWORD }).expect(200);
    tokens[role] = res.body.data.accessToken;
  }
});

afterAll(stopDb);

describe('route list', () => {
  it('finds every protected route in the route files', () => {
    const declared = (file) => (fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8').match(/router\.(get|post|put|patch|delete)\(/g) || []).length;
    expect(userRoutes).toHaveLength(37);
    expect(adminRoutes).toHaveLength(declared('admin.routes.js'));
    expect(userRoutes.length).toBe(declared('worker.routes.js') - 1 + declared('employer.routes.js') + declared('account.routes.js'));
  });
});

describe('worker and employer routes', () => {
  it.each(userRoutes.map((r) => [`${r.method.toUpperCase()} ${r.path}`, r]))('%s needs a login', async (name, route) => {
    const res = await call(route);
    expect(res.status).toBe(401);
  });

  it.each(userRoutes.map((r) => [`${r.method.toUpperCase()} ${r.path}`, r]))('%s refuses an admin token', async (name, route) => {
    const res = await call(route, tokens['super-admin']);
    expect(res.status).toBe(401);
  });

  it.each(userRoutes.map((r) => [`${r.method.toUpperCase()} ${r.path}`, r]))('%s only lets in the right role', async (name, route) => {
    for (const role of ['worker', 'employer']) {
      const res = await call(route, tokens[role]);
      if (allowed[route.guard].includes(role)) expect([401, 403]).not.toContain(res.status);
      else expect(res.status).toBe(403);
    }
  });
});

describe('admin routes', () => {
  it.each(adminRoutes.map((r) => [`${r.method.toUpperCase()} /admin${r.path}`, r]))('%s needs an admin', async (name, route) => {
    const adminRoute = { ...route, path: `/admin${route.path}` };
    expect((await call(adminRoute)).status).toBe(401);
    expect((await call(adminRoute, tokens.worker)).status).toBe(401);
    expect((await call(adminRoute, tokens.employer)).status).toBe(401);
  });

  it.each(adminRoutes.map((r) => [`${r.method.toUpperCase()} /admin${r.path} (${r.guard})`, r]))('%s follows the permission list', async (name, route) => {
    const adminRoute = { ...route, path: `/admin${route.path}` };
    for (const role of ['super-admin', 'moderator', 'support']) {
      const res = await call(adminRoute, tokens[role]);
      const has = role === 'super-admin' || ROLE_PERMISSIONS[role].includes(route.guard);
      if (has) expect([401, 403]).not.toContain(res.status);
      else expect(res.status).toBe(403);
    }
  });
});
