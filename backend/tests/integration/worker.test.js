const fs = require('node:fs');
const request = require('supertest');
const createApp = require('../../src/app');
const env = require('../../src/config/env');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { runDemoSeed } = require('../../src/seeds/demo');
const { Job, JobCategory, Location, Notification, PortfolioFile, DesignerProfile } = require('../../src/models');

let app;
let surat;
let varachha;
let otherArea;
let category;
let openJob;
let pendingJob;
let expiredJob;

const JPEG = Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), Buffer.alloc(200, 7)]);

beforeAll(async () => {
  await startDb();
  await runSeed();
  await runDemoSeed();
  app = createApp();
  surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  varachha = await Location.findOne({ type: 'area', slug: 'varachha' }).lean();
  const otherCity = await Location.findOne({ type: 'city', _id: { $ne: surat._id } }).lean();
  otherArea = await Location.create({ type: 'area', slug: 'test-other-area', name: { en: 'Other area' }, parent: otherCity._id });
  category = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
  openJob = await Job.findOne({ status: 'approved', expiresAt: { $gt: new Date() } }).lean();
  pendingJob = await Job.findOne({ status: 'pending' }).lean();
  expiredJob = await Job.findOne({ status: 'expired' }).lean();
});

afterAll(async () => {
  await stopDb();
  fs.rmSync(env.LOCAL_UPLOAD_DIR, { recursive: true, force: true });
});

const call = (method, url, token) => {
  const req = request(app)[method](`/api/v1${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

const profileBody = (overrides = {}) => ({
  fullName: 'Ramesh Patel',
  whatsapp: '98250 11111',
  city: String(surat._id),
  area: String(varachha._id),
  isFresher: false,
  experienceYears: 4,
  categories: [String(category._id)],
  skills: ['multi-head-machine', 'thread-setting'],
  software: [],
  expectedSalary: { min: 15000, max: 20000, paymentType: 'monthly' },
  jobTypes: ['full-time'],
  availability: 'available',
  about: 'Four years on Tajima multi-head machines.',
  ...overrides,
});

async function newWorker({ withProfile = true } = {}) {
  const session = await loginUser(app, { role: 'worker' });
  if (withProfile) await call('put', '/me/worker-profile', session.accessToken).send(profileBody()).expect(201);
  return session;
}

async function upload(token, kind, bytes = JPEG, contentType = 'image/jpeg') {
  const presign = await call('post', '/uploads/presign', token).send({ kind, contentType, size: bytes.length });
  if (presign.status !== 200) return { presign };
  const path = new URL(presign.body.data.uploadUrl).pathname;
  const put = await request(app).put(path).set('Content-Type', contentType).send(bytes);
  return { presign, put, token: presign.body.data.uploadToken };
}

describe('worker profile', () => {
  it('needs a logged-in worker', async () => {
    await call('get', '/me/worker-profile').expect(401);
    const employer = await loginUser(app, { role: 'employer' });
    const res = await call('get', '/me/worker-profile', employer.accessToken);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns null before the profile exists, then creates and updates it', async () => {
    const { accessToken } = await newWorker({ withProfile: false });
    expect((await call('get', '/me/worker-profile', accessToken).expect(200)).body.data).toBeNull();

    const createdRes = await call('put', '/me/worker-profile', accessToken).send(profileBody());
    expect(createdRes.status).toBe(201);
    expect(createdRes.body.data).toMatchObject({
      fullName: 'Ramesh Patel',
      whatsapp: '+919825011111',
      city: { slug: 'surat' },
      area: { slug: 'varachha' },
      categories: [{ slug: 'embroidery-machine-operator' }],
      photo: null,
      portfolio: [],
      designer: null,
    });
    expect(createdRes.body.data.completeness.missing).toEqual(['photo']);

    const updated = await call('put', '/me/worker-profile', accessToken).send(profileBody({ isFresher: true, experienceYears: 9, whatsapp: null, about: '' }));
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ isFresher: true, experienceYears: 0, whatsapp: null, about: null });
  });

  it('rejects unknown places, areas of another city, unknown skills and extra fields', async () => {
    const { accessToken } = await newWorker({ withProfile: false });
    let res = await call('put', '/me/worker-profile', accessToken).send(profileBody({ area: String(otherArea._id) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('area');

    res = await call('put', '/me/worker-profile', accessToken).send(profileBody({ city: String(varachha._id) }));
    expect(res.body.error.details[0].field).toBe('city');

    res = await call('put', '/me/worker-profile', accessToken).send(profileBody({ skills: ['flying'] }));
    expect(res.body.error.details[0]).toMatchObject({ field: 'skills' });

    res = await call('put', '/me/worker-profile', accessToken).send({ ...profileBody(), isVerified: true });
    expect(res.status).toBe(400);

    res = await call('put', '/me/worker-profile', accessToken).send(profileBody({ expectedSalary: { min: 20000, max: 10000, paymentType: 'monthly' } }));
    expect(res.status).toBe(400);
  });
});

describe('designer listing', () => {
  it('needs a worker profile, then appears in the public directory and can be hidden', async () => {
    const noProfile = await newWorker({ withProfile: false });
    const body = { designCategories: ['punching'], software: ['wilcom-e4-2'], products: ['saree'], rate: { amount: 300, maxAmount: 800, per: 'design' }, headline: 'Border designs in Wilcom' };
    const blocked = await call('put', '/me/designer-listing', noProfile.accessToken).send(body);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('PROFILE_REQUIRED');

    const { accessToken } = await newWorker();
    const res = await call('put', '/me/designer-listing', accessToken).send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.designer).toMatchObject({ designCategories: ['punching'], isListed: true, rate: { amount: 300, per: 'design' } });

    const id = res.body.data.designer.id;
    const pub = await call('get', `/designers/${id}`).expect(200);
    expect(pub.body.data).toMatchObject({ name: 'Ramesh Patel', experienceYears: 4, city: { slug: 'surat' } });

    await call('put', '/me/designer-listing', accessToken).send({ ...body, isListed: false }).expect(200);
    await call('get', `/designers/${id}`).expect(404);

    await call('put', '/me/worker-profile', accessToken).send(profileBody({ experienceYears: 7 })).expect(200);
    expect((await DesignerProfile.findById(id).lean()).experienceYears).toBe(7);
  });
});

describe('uploads', () => {
  it('needs a profile before presigning', async () => {
    const { accessToken } = await newWorker({ withProfile: false });
    const res = await call('post', '/uploads/presign', accessToken).send({ kind: 'portfolio', contentType: 'image/jpeg', size: 100 });
    expect(res.body.error.code).toBe('PROFILE_REQUIRED');
  });

  it('validates the presign request', async () => {
    const { accessToken } = await newWorker();
    let res = await call('post', '/uploads/presign', accessToken).send({ kind: 'portfolio', contentType: 'image/gif', size: 100 });
    expect(res.status).toBe(400);
    res = await call('post', '/uploads/presign', accessToken).send({ kind: 'portfolio', contentType: 'image/jpeg', size: 6 * 1024 * 1024 });
    expect(res.status).toBe(400);
    res = await call('post', '/uploads/presign', accessToken).send({ kind: 'document', contentType: 'image/jpeg', size: 100 });
    expect(res.status).toBe(400);
    res = await call('post', '/uploads/presign', accessToken).send({ kind: 'logo', contentType: 'image/jpeg', size: 100 });
    expect(res.status).toBe(403);
  });

  it('uploads a profile photo, serves it and replaces the old one', async () => {
    const { accessToken } = await newWorker();
    const first = await upload(accessToken, 'profile-photo');
    expect(first.put.status).toBe(200);
    const confirmed = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: first.token, width: 400, height: 400 });
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.data.profile.photo).toMatchObject({ moderation: 'pending', width: 400 });
    expect(confirmed.body.data.profile.completeness.percent).toBe(100);

    const fileUrl = new URL(confirmed.body.data.file.url);
    const served = await request(app).get(fileUrl.pathname).expect(200);
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const again = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: first.token });
    expect(again.status).toBe(409);

    const second = await upload(accessToken, 'profile-photo');
    const replaced = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: second.token }).expect(201);
    expect(replaced.body.data.profile.photo.id).not.toBe(confirmed.body.data.file.id);
    expect(await PortfolioFile.findById(confirmed.body.data.file.id).lean()).toBeNull();
    await request(app).get(fileUrl.pathname).expect(404);
  });

  it('rejects files that are not the declared image, wrong sizes and other users tokens', async () => {
    const { accessToken } = await newWorker();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'.padEnd(120, ' '));
    const fake = await upload(accessToken, 'portfolio', svg, 'image/png');
    expect(fake.put.status).toBe(200);
    const res = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: fake.token });
    expect(res.body.error.code).toBe('UPLOAD_INVALID');

    const presign = await call('post', '/uploads/presign', accessToken).send({ kind: 'portfolio', contentType: 'image/jpeg', size: 50 });
    const put = await request(app).put(new URL(presign.body.data.uploadUrl).pathname).set('Content-Type', 'image/jpeg').send(JPEG);
    expect(put.status).toBe(400);
    const missing = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: presign.body.data.uploadToken });
    expect(missing.body.error.code).toBe('UPLOAD_MISSING');

    const wrongType = await request(app).put(new URL(presign.body.data.uploadUrl).pathname).set('Content-Type', 'image/png').send(JPEG.subarray(0, 50));
    expect(wrongType.status).toBe(400);

    const other = await newWorker();
    const mine = await upload(accessToken, 'portfolio');
    const stolen = await call('post', '/uploads/confirm', other.accessToken).send({ uploadToken: mine.token });
    expect(stolen.status).toBe(403);

    const tampered = await request(app).put(`/api/v1/uploads/local/${'a'.repeat(40)}.${'b'.repeat(43)}`).set('Content-Type', 'image/jpeg').send(JPEG);
    expect(tampered.status).toBe(403);
  });

  it('adds and removes portfolio images', async () => {
    const { accessToken } = await newWorker();
    const up = await upload(accessToken, 'portfolio');
    const res = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: up.token, caption: 'Saree border' }).expect(201);
    expect(res.body.data.profile.portfolio).toHaveLength(1);
    expect(res.body.data.file).toMatchObject({ caption: 'Saree border', moderation: 'pending' });

    const other = await newWorker();
    await call('delete', `/me/portfolio/${res.body.data.file.id}`, other.accessToken).expect(404);

    const removed = await call('delete', `/me/portfolio/${res.body.data.file.id}`, accessToken).expect(200);
    expect(removed.body.data.portfolio).toHaveLength(0);
  });
});

describe('applications', () => {
  it('needs a worker profile and an open, public job', async () => {
    const noProfile = await newWorker({ withProfile: false });
    let res = await call('post', `/jobs/${openJob._id}/apply`, noProfile.accessToken).send({});
    expect(res.body.error.code).toBe('PROFILE_REQUIRED');

    const { accessToken } = await newWorker();
    res = await call('post', `/jobs/${pendingJob._id}/apply`, accessToken).send({});
    expect(res.status).toBe(404);
    res = await call('post', `/jobs/${expiredJob._id}/apply`, accessToken).send({});
    expect(res.status).toBe(410);
    expect(res.body.error.code).toBe('JOB_CLOSED');

    const employer = await loginUser(app, { role: 'employer' });
    await call('post', `/jobs/${openJob._id}/apply`, employer.accessToken).send({}).expect(403);
  });

  it('applies once, lists, withdraws and can apply again', async () => {
    const { accessToken } = await newWorker();
    const before = (await Job.findById(openJob._id).lean()).counts.applications;

    const applied = await call('post', `/jobs/${openJob._id}/apply`, accessToken).send({ coverNote: 'Available from Monday' });
    expect(applied.status).toBe(201);
    expect(applied.body.data.status).toBe('applied');
    expect((await Job.findById(openJob._id).lean()).counts.applications).toBe(before + 1);
    expect(await Notification.countDocuments({ type: 'application.new', 'params.workerName': 'Ramesh Patel' })).toBeGreaterThan(0);

    const twice = await call('post', `/jobs/${openJob._id}/apply`, accessToken).send({});
    expect(twice.status).toBe(409);
    expect(twice.body.error.code).toBe('ALREADY_APPLIED');

    const list = await call('get', '/me/applications', accessToken).expect(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0]).toMatchObject({ status: 'applied', coverNote: 'Available from Monday', canWithdraw: true, job: { id: String(openJob._id), isOpen: true } });
    expect(JSON.stringify(list.body)).not.toMatch(/\+917000000/);

    const state = await call('get', `/me/job-state/${openJob._id}`, accessToken).expect(200);
    expect(state.body.data).toMatchObject({ hasProfile: true, application: { status: 'applied' } });

    const appId = list.body.data[0].id;
    const other = await newWorker();
    await call('delete', `/me/applications/${appId}`, other.accessToken).expect(404);

    const withdrawn = await call('delete', `/me/applications/${appId}`, accessToken).expect(200);
    expect(withdrawn.body.data.status).toBe('withdrawn');
    await call('delete', `/me/applications/${appId}`, accessToken).expect(409);

    const reapplied = await call('post', `/jobs/${openJob._id}/apply`, accessToken).send({});
    expect(reapplied.status).toBe(201);
    expect(reapplied.body.data.id).toBe(appId);
    expect((await Job.findById(openJob._id).lean()).counts.applications).toBe(before + 1);

    const filtered = await call('get', '/me/applications?status=withdrawn', accessToken).expect(200);
    expect(filtered.body.meta.total).toBe(0);
  });
});

describe('saved jobs', () => {
  it('saves idempotently, lists closed jobs too and unsaves', async () => {
    const { accessToken } = await newWorker({ withProfile: false });
    await call('put', `/me/saved-jobs/${openJob._id}`, accessToken).expect(200);
    await call('put', `/me/saved-jobs/${openJob._id}`, accessToken).expect(200);
    await call('put', `/me/saved-jobs/${expiredJob._id}`, accessToken).expect(200);
    await call('put', `/me/saved-jobs/${pendingJob._id}`, accessToken).expect(404);

    const list = await call('get', '/me/saved-jobs', accessToken).expect(200);
    expect(list.body.meta.total).toBe(2);
    expect(list.body.data[0].job).toMatchObject({ id: String(expiredJob._id), isOpen: false });

    const state = await call('get', `/me/job-state/${openJob._id}`, accessToken).expect(200);
    expect(state.body.data).toEqual({ hasProfile: false, saved: true, application: null });

    await call('delete', `/me/saved-jobs/${openJob._id}`, accessToken).expect(200);
    await call('delete', `/me/saved-jobs/${openJob._id}`, accessToken).expect(200);
    expect((await call('get', '/me/saved-jobs', accessToken)).body.meta.total).toBe(1);
  });
});
