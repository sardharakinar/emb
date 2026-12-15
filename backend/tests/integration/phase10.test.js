const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { User, Job, JobCategory, Location, EmployerProfile, WorkerProfile, DesignerProfile } = require('../../src/models');

const DAY = 24 * 60 * 60 * 1000;
const PHONE = /(\+91)?[6-9]\d{9}/;
const PRIVATE_KEYS = ['contactNumber', 'whatsappNumber', 'mobile', 'email', 'passwordHash', 'fingerprint'];

let app;
let surat;
let ahmedabad;
let operator;
let designerCat;
let employer;
let designer;
let openJob;
let closedJob;

const get = (url) => request(app).get(`/api/v1${url}`);

function findKey(value, keys, path = '') {
  if (value === null || typeof value !== 'object') return null;
  for (const [key, child] of Object.entries(value)) {
    if (keys.includes(key)) return `${path}${key}`;
    const nested = findKey(child, keys, `${path}${key}.`);
    if (nested) return nested;
  }
  return null;
}

function jobData(overrides = {}) {
  const now = new Date();
  return {
    employer: employer._id,
    category: operator._id,
    companyName: 'Om Sai Embroidery',
    city: surat._id,
    title: 'Computer Embroidery Operator',
    salary: { min: 14000, max: 18000, paymentType: 'monthly' },
    jobType: 'full-time',
    description: 'Operate 12-head embroidery machines on day shift.',
    contactNumber: '+919825099999',
    whatsappNumber: '+919825088888',
    status: 'approved',
    approvedAt: now,
    expiresAt: new Date(now.getTime() + 30 * DAY),
    ...overrides,
  };
}

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
  surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  ahmedabad = await Location.findOne({ type: 'city', slug: { $ne: 'surat' } }).lean();
  operator = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
  designerCat = await JobCategory.findOne({ slug: { $ne: 'embroidery-machine-operator' } }).lean();

  const owner = await loginUser(app, { role: 'employer' });
  employer = await EmployerProfile.create({ user: owner.user.id, companyName: 'Om Sai Embroidery', city: surat._id });

  openJob = await Job.create(jobData());
  await Job.create(jobData({ title: 'Thread Cutter', category: designerCat._id }));
  await Job.create(jobData({ title: 'Machine Helper', city: ahmedabad._id }));
  closedJob = await Job.create(jobData({ title: 'Old Opening', expiresAt: new Date(Date.now() - DAY) }));
  await Job.create(jobData({ title: 'Waiting Review', status: 'pending', approvedAt: null }));

  const worker = await loginUser(app, { role: 'worker' });
  const profile = await WorkerProfile.create({ user: worker.user.id, fullName: 'Kiran Desai', city: surat._id, isFresher: false });
  await User.updateOne({ _id: worker.user.id }, { $set: { email: 'kiran@example.com' } });
  designer = await DesignerProfile.create({
    user: worker.user.id,
    worker: profile._id,
    city: surat._id,
    designCategories: ['punching'],
    software: [],
    products: [],
    isListed: true,
  });
  const hidden = await loginUser(app, { role: 'worker' });
  const hiddenProfile = await WorkerProfile.create({ user: hidden.user.id, fullName: 'Hidden Designer', city: surat._id, isFresher: true });
  await DesignerProfile.create({ user: hidden.user.id, worker: hiddenProfile._id, city: surat._id, designCategories: ['punching'], software: [], products: [], isListed: false });
});

afterAll(stopDb);

describe('sitemap data', () => {
  it('summarises open jobs, listed designers and landing pages', async () => {
    const res = await get('/sitemap').expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=600, stale-while-revalidate=1800');
    const { data } = res.body;
    expect(data.pageSize).toBe(5000);
    expect(data.jobs).toMatchObject({ total: 3, pages: 1 });
    expect(data.designers).toMatchObject({ total: 1, pages: 1 });
    expect(new Date(data.jobs.lastmod).getTime()).not.toBeNaN();

    const cityLandings = data.landings.filter((l) => l.category === null);
    expect(cityLandings[0]).toMatchObject({ city: 'surat', jobs: 2 });
    expect(cityLandings).toContainEqual(expect.objectContaining({ city: ahmedabad.slug, jobs: 1 }));
    expect(data.landings).toContainEqual(expect.objectContaining({ city: 'surat', category: operator.slug, jobs: 1 }));
    expect(data.landings).toContainEqual(expect.objectContaining({ city: 'surat', category: designerCat.slug, jobs: 1 }));
    const firstPair = data.landings.findIndex((l) => l.category !== null);
    expect(data.landings.slice(firstPair).every((l) => l.category !== null)).toBe(true);
  });

  it('skips landings for inactive cities', async () => {
    await Location.updateOne({ _id: ahmedabad._id }, { $set: { isActive: false } });
    const res = await get('/sitemap').expect(200);
    expect(res.body.data.landings.some((l) => l.city === ahmedabad.slug)).toBe(false);
    await Location.updateOne({ _id: ahmedabad._id }, { $set: { isActive: true } });
  });

  it('lists only open job slugs', async () => {
    const res = await get('/sitemap/jobs?page=1').expect(200);
    const slugs = res.body.data.map((j) => j.slug);
    expect(slugs).toHaveLength(3);
    expect(slugs).toContain(openJob.slug);
    expect(slugs).not.toContain(closedJob.slug);
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['lastmod', 'slug']);
    expect((await get('/sitemap/jobs?page=2').expect(200)).body.data).toEqual([]);
  });

  it('lists only listed designers', async () => {
    const res = await get('/sitemap/designers').expect(200);
    expect(res.body.data).toEqual([{ id: String(designer._id), lastmod: expect.any(String) }]);
  });

  it('validates the page number', async () => {
    expect((await get('/sitemap/jobs?page=0')).status).toBe(400);
    expect((await get('/sitemap/jobs?page=abc')).status).toBe(400);
    expect((await get('/sitemap/jobs?page=1&extra=1')).status).toBe(400);
  });
});

describe('private data on public endpoints', () => {
  it.each([
    ['job list', () => '/jobs'],
    ['job detail', () => `/jobs/${openJob.slug}`],
    ['designer list', () => '/designers'],
    ['designer detail', () => `/designers/${designer._id}`],
    ['sitemap', () => '/sitemap'],
    ['sitemap jobs', () => '/sitemap/jobs'],
    ['sitemap designers', () => '/sitemap/designers'],
  ])('%s never contains phone numbers or emails', async (name, url) => {
    const res = await get(url()).expect(200);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(PHONE);
    expect(body).not.toContain('kiran@example.com');
    expect(findKey(res.body, PRIVATE_KEYS)).toBeNull();
  });

  it('only reveals a job phone number to a signed-in user', async () => {
    expect((await get(`/jobs/${openJob._id}/contact`)).status).toBe(401);
    const viewer = await loginUser(app, { role: 'worker' });
    const res = await get(`/jobs/${openJob._id}/contact`).set('Authorization', `Bearer ${viewer.accessToken}`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain('9825099999');
  });
});

describe('security basics', () => {
  it('sends secure headers on API responses', async () => {
    const res = await get('/jobs').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=/);
    expect(res.headers['content-security-policy']).toMatch(/default-src 'self'/);
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('blocks operator injection in query strings and bodies', async () => {
    const query = await get('/jobs?city[$ne]=x');
    expect(query.status).toBe(400);
    const body = await request(app).post('/api/v1/auth/otp/request').send({ mobile: { $gt: '' } });
    expect(body.status).toBe(400);
    expect(body.body.error.code).toBe('UNSAFE_INPUT');
  });

  it('keeps custom messages for missing fields', async () => {
    const res = await request(app).post('/api/v1/auth/otp/request').send({});
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error)).toContain('mobile is required');
    const wrongType = await request(app).post('/api/v1/auth/otp/request').send({ mobile: 12345 });
    expect(wrongType.status).toBe(400);
    expect(JSON.stringify(wrongType.body.error)).not.toContain('mobile is required');
  });

  it('rejects oversized JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/otp/request')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ mobile: 'x'.repeat(200 * 1024) }));
    expect(res.status).toBe(413);
  });
});
