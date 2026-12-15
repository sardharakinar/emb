const fs = require('node:fs');
const request = require('supertest');
const createApp = require('../../src/app');
const env = require('../../src/config/env');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { Job, JobCategory, Location, EmployerProfile, Notification, ContactLog, WebsiteSetting } = require('../../src/models');
const { expireJobs } = require('../../src/services/employer-jobs.service');

let app;
let surat;
let varachha;
let category;

const JPEG = Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), Buffer.alloc(200, 7)]);

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
  surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  varachha = await Location.findOne({ type: 'area', slug: 'varachha' }).lean();
  category = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
});

afterAll(async () => {
  await stopDb();
  fs.rmSync(env.LOCAL_UPLOAD_DIR, { recursive: true, force: true });
});

const call = (method, url, token) => {
  const req = request(app)[method](`/api/v1${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

const companyBody = (overrides = {}) => ({
  companyName: 'Shree Hari Embroidery',
  ownerName: 'Mahesh Desai',
  gstNumber: null,
  address: 'Plot 12, Hirabaug',
  city: String(surat._id),
  area: String(varachha._id),
  machineCount: 8,
  products: ['saree', 'lehenga'],
  about: 'Multi-head machine workshop for sarees.',
  ...overrides,
});

const jobBody = (overrides = {}) => ({
  title: 'Multi-head Machine Operator',
  category: String(category._id),
  city: String(surat._id),
  area: String(varachha._id),
  address: 'Plot 12, Hirabaug',
  salary: { min: 15000, max: 20000, paymentType: 'monthly', negotiable: false },
  experience: { min: 1, max: 5, fresherAllowed: false },
  education: '10th-pass',
  jobType: 'full-time',
  workFromHome: false,
  vacancies: 2,
  skills: ['multi-head-machine'],
  products: ['saree'],
  description: 'Run a 12-head Tajima machine on day shift. Thread setting needed.',
  contactNumber: '98250 22222',
  whatsappNumber: null,
  deadline: null,
  ...overrides,
});

async function newEmployer({ withProfile = true, verified = false } = {}) {
  const session = await loginUser(app, { role: 'employer' });
  if (withProfile) {
    await call('put', '/me/employer-profile', session.accessToken).send(companyBody()).expect(201);
    if (verified) await EmployerProfile.updateOne({ user: session.user.id }, { $set: { 'verification.status': 'verified' } });
  }
  return session;
}

async function newWorker() {
  const session = await loginUser(app, { role: 'worker' });
  await call('put', '/me/worker-profile', session.accessToken)
    .send({
      fullName: 'Kishan Rathod',
      whatsapp: '98250 33333',
      city: String(surat._id),
      isFresher: false,
      experienceYears: 3,
      categories: [String(category._id)],
      skills: ['multi-head-machine'],
      jobTypes: ['full-time'],
    })
    .expect(201);
  return session;
}

async function approvedJob(token, overrides = {}) {
  const created = await call('post', '/me/jobs', token).send(jobBody(overrides)).expect(201);
  const id = created.body.data.id;
  await Job.updateOne({ _id: id }, { $set: { status: 'approved', approvedAt: new Date(), expiresAt: new Date(Date.now() + 10 * 86400000) } });
  return id;
}

describe('employer profile', () => {
  it('is only for employers', async () => {
    await call('get', '/me/employer-profile').expect(401);
    const worker = await loginUser(app, { role: 'worker' });
    await call('get', '/me/employer-profile', worker.accessToken).expect(403);
  });

  it('returns null, then creates and updates the profile', async () => {
    const { accessToken } = await newEmployer({ withProfile: false });
    const empty = await call('get', '/me/employer-profile', accessToken).expect(200);
    expect(empty.body.data).toBeNull();

    const created = await call('put', '/me/employer-profile', accessToken).send(companyBody({ gstNumber: '24aaacs1234a1z5' })).expect(201);
    expect(created.body.data).toMatchObject({ companyName: 'Shree Hari Embroidery', gstNumber: '24AAACS1234A1Z5', machineCount: 8, verification: { status: 'none' } });
    expect(created.body.data.city.slug).toBe('surat');
    expect(created.body.data.completeness.missing).toEqual(['logo']);

    const updated = await call('put', '/me/employer-profile', accessToken).send(companyBody({ machineCount: null, about: null })).expect(200);
    expect(updated.body.data.machineCount).toBeNull();
    expect(updated.body.data.completeness.missing).toEqual(expect.arrayContaining(['machineCount', 'about']));
  });

  it('rejects a bad GST number, unknown products and an area of another city', async () => {
    const { accessToken } = await newEmployer({ withProfile: false });
    const gst = await call('put', '/me/employer-profile', accessToken).send(companyBody({ gstNumber: '12345' })).expect(400);
    expect(gst.body.error.details[0].field).toBe('gstNumber');
    await call('put', '/me/employer-profile', accessToken).send(companyBody({ products: ['spaceship'] })).expect(400);
    const otherCity = await Location.findOne({ type: 'city', _id: { $ne: surat._id } }).lean();
    const area = await call('put', '/me/employer-profile', accessToken).send(companyBody({ city: String(otherCity._id) })).expect(400);
    expect(area.body.error.details[0].field).toBe('area');
  });

  it('requests verification once and resets it when the company name changes', async () => {
    const { accessToken, user } = await newEmployer();
    const noGst = await call('post', '/me/verification', accessToken).send({}).expect(400);
    expect(noGst.body.error.details[0].field).toBe('gstNumber');

    const pending = await call('post', '/me/verification', accessToken).send({ gstNumber: '24AAACS1234A1Z5' }).expect(200);
    expect(pending.body.data.verification.status).toBe('pending');
    await call('post', '/me/verification', accessToken).send({}).expect(409);

    await EmployerProfile.updateOne({ user: user.id }, { $set: { 'verification.status': 'verified' } });
    const renamed = await call('put', '/me/employer-profile', accessToken).send(companyBody({ companyName: 'New Name Works', gstNumber: '24AAACS1234A1Z5' })).expect(200);
    expect(renamed.body.data.verification.status).toBe('none');
  });

  it('uploads and removes a logo; workers cannot upload logos', async () => {
    const { accessToken } = await newEmployer();
    const presign = await call('post', '/uploads/presign', accessToken).send({ kind: 'logo', contentType: 'image/jpeg', size: JPEG.length }).expect(200);
    await request(app).put(new URL(presign.body.data.uploadUrl).pathname).set('Content-Type', 'image/jpeg').send(JPEG).expect(200);
    const confirmed = await call('post', '/uploads/confirm', accessToken).send({ uploadToken: presign.body.data.uploadToken }).expect(201);
    expect(confirmed.body.data.profile.logo).toMatchObject({ moderation: 'pending' });

    await call('post', '/uploads/presign', accessToken).send({ kind: 'portfolio', contentType: 'image/jpeg', size: 10 }).expect(403);
    const removed = await call('delete', '/me/employer-profile/logo', accessToken).expect(200);
    expect(removed.body.data.logo).toBeNull();

    const worker = await newWorker();
    await call('post', '/uploads/presign', worker.accessToken).send({ kind: 'logo', contentType: 'image/jpeg', size: 10 }).expect(403);
  });
});

describe('employer jobs', () => {
  it('needs a company profile before posting', async () => {
    const { accessToken } = await newEmployer({ withProfile: false });
    const res = await call('post', '/me/jobs', accessToken).send(jobBody()).expect(409);
    expect(res.body.error.code).toBe('PROFILE_REQUIRED');
  });

  it('validates the job form', async () => {
    const { accessToken } = await newEmployer();
    const res = await call('post', '/me/jobs', accessToken)
      .send(jobBody({ title: 'x', salary: { min: 20000, max: 1000, paymentType: 'monthly' }, contactNumber: '12', deadline: '2001-01-01' }))
      .expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'salary.max', 'contactNumber', 'deadline']));
    const noSalary = await call('post', '/me/jobs', accessToken).send(jobBody({ salary: { paymentType: 'monthly' } })).expect(400);
    expect(noSalary.body.error.details[0].field).toBe('salary.min');
    await call('post', '/me/jobs', accessToken).send(jobBody({ skills: ['flying'] })).expect(400);
  });

  it('creates a draft, submits it for review and keeps it off the public site', async () => {
    const { accessToken } = await newEmployer();
    const created = await call('post', '/me/jobs', accessToken).send(jobBody()).expect(201);
    const job = created.body.data;
    expect(job).toMatchObject({ status: 'draft', contactNumber: '+919825022222', canSubmit: true, canRenew: false });

    const submitted = await call('post', `/me/jobs/${job.id}/submit`, accessToken).expect(200);
    expect(submitted.body.data.status).toBe('pending');
    await call('post', `/me/jobs/${job.id}/submit`, accessToken).expect(409);
    await call('get', `/jobs/${job.slug}`).expect(404);

    const list = await call('get', '/me/jobs?status=active', accessToken).expect(200);
    expect(list.body.data.map((j) => j.id)).toEqual([job.id]);
    expect(list.body.meta.counts).toMatchObject({ pending: 1, active: 1, all: 1 });
  });

  it('auto-approves jobs of verified employers with an expiry date', async () => {
    const { accessToken } = await newEmployer({ verified: true });
    const created = await call('post', '/me/jobs', accessToken).send(jobBody({ title: 'Aari Karigar' })).expect(201);
    const res = await call('post', `/me/jobs/${created.body.data.id}/submit`, accessToken).expect(200);
    expect(res.body.data.status).toBe('approved');
    const days = (new Date(res.body.data.expiresAt) - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThanOrEqual(30);
    await call('get', `/jobs/${res.body.data.slug}`).expect(200);
  });

  it('ends the job on the deadline when it comes before the normal expiry', async () => {
    const { accessToken } = await newEmployer({ verified: true });
    const deadline = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const created = await call('post', '/me/jobs', accessToken).send(jobBody({ title: 'Sequence Worker', deadline })).expect(201);
    const res = await call('post', `/me/jobs/${created.body.data.id}/submit`, accessToken).expect(200);
    expect(new Date(res.body.data.expiresAt).toISOString()).toBe(new Date(new Date(`${deadline}T00:00:00Z`).getTime() + 86400000).toISOString());
  });

  it('blocks a second live copy of the same job', async () => {
    const { accessToken } = await newEmployer();
    const first = await call('post', '/me/jobs', accessToken).send(jobBody()).expect(201);
    await call('post', `/me/jobs/${first.body.data.id}/submit`, accessToken).expect(200);
    const second = await call('post', '/me/jobs', accessToken).send(jobBody({ title: 'multi-head machine OPERATOR!' })).expect(201);
    const res = await call('post', `/me/jobs/${second.body.data.id}/submit`, accessToken).expect(409);
    expect(res.body.error).toMatchObject({ code: 'DUPLICATE_JOB', details: { jobId: first.body.data.id } });
  });

  it('sends an approved job back for review only when key fields change', async () => {
    const { accessToken } = await newEmployer();
    const id = await approvedJob(accessToken);

    const minor = await call('put', `/me/jobs/${id}`, accessToken).send(jobBody({ vacancies: 5 })).expect(200);
    expect(minor.body.data.status).toBe('approved');
    expect(minor.body.meta.sentForReview).toBe(false);

    const major = await call('put', `/me/jobs/${id}`, accessToken).send(jobBody({ vacancies: 5, salary: { min: 18000, max: 22000, paymentType: 'monthly' } })).expect(200);
    expect(major.body.data.status).toBe('pending');
    expect(major.body.meta.sentForReview).toBe(true);
  });

  it('keeps a verified employer’s edited job live', async () => {
    const { accessToken } = await newEmployer({ verified: true });
    const id = await approvedJob(accessToken);
    const res = await call('put', `/me/jobs/${id}`, accessToken).send(jobBody({ title: 'Senior Machine Operator' })).expect(200);
    expect(res.body.data.status).toBe('approved');
  });

  it('respects the auto-approve setting', async () => {
    await WebsiteSetting.updateOne({ key: 'main' }, { $set: { autoApproveVerifiedEmployers: false } });
    try {
      const { accessToken } = await newEmployer({ verified: true });
      const created = await call('post', '/me/jobs', accessToken).send(jobBody({ title: 'Zardosi Karigar' })).expect(201);
      const res = await call('post', `/me/jobs/${created.body.data.id}/submit`, accessToken).expect(200);
      expect(res.body.data.status).toBe('pending');
    } finally {
      await WebsiteSetting.updateOne({ key: 'main' }, { $set: { autoApproveVerifiedEmployers: true } });
    }
  });

  it('closes, renews, expires and deletes jobs', async () => {
    const { accessToken } = await newEmployer();
    const id = await approvedJob(accessToken);

    const closed = await call('post', `/me/jobs/${id}/close`, accessToken).expect(200);
    expect(closed.body.data).toMatchObject({ status: 'closed', canEdit: false, canRenew: true });
    await call('put', `/me/jobs/${id}`, accessToken).send(jobBody()).expect(409);
    await call('post', `/me/jobs/${id}/close`, accessToken).expect(409);

    const renewed = await call('post', `/me/jobs/${id}/renew`, accessToken).expect(200);
    expect(renewed.body.data.status).toBe('approved');
    expect(renewed.body.data.closedAt).toBeNull();

    await Job.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const one = await call('get', `/me/jobs/${id}`, accessToken).expect(200);
    expect(one.body.data.status).toBe('expired');
    expect((await Job.findById(id).lean()).status).toBe('expired');
    await call('post', `/me/jobs/${id}/renew`, accessToken).expect(200);

    const draft = await call('post', '/me/jobs', accessToken).send(jobBody({ title: 'Thread Cutter' })).expect(201);
    await call('post', `/me/jobs/${draft.body.data.id}/renew`, accessToken).expect(409);

    await call('delete', `/me/jobs/${id}`, accessToken).expect(200);
    await call('get', `/me/jobs/${id}`, accessToken).expect(404);
  });

  it('expireJobs marks old approved jobs as expired', async () => {
    const { accessToken } = await newEmployer();
    const id = await approvedJob(accessToken);
    await Job.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await expireJobs()).toBeGreaterThanOrEqual(1);
    expect((await Job.findById(id).lean()).status).toBe('expired');
  });

  it('never shows or changes another employer’s jobs', async () => {
    const owner = await newEmployer();
    const other = await newEmployer();
    const id = await approvedJob(owner.accessToken);
    await call('get', `/me/jobs/${id}`, other.accessToken).expect(404);
    await call('put', `/me/jobs/${id}`, other.accessToken).send(jobBody()).expect(404);
    await call('post', `/me/jobs/${id}/close`, other.accessToken).expect(404);
    await call('delete', `/me/jobs/${id}`, other.accessToken).expect(404);
    await call('get', `/me/jobs/${id}/applications`, other.accessToken).expect(404);
  });

  it('updates the company name on existing jobs', async () => {
    const { accessToken } = await newEmployer();
    const id = await approvedJob(accessToken);
    await call('put', '/me/employer-profile', accessToken).send(companyBody({ companyName: 'Renamed Embroidery' })).expect(200);
    expect((await Job.findById(id).lean()).companyName).toBe('Renamed Embroidery');
  });
});

describe('employer applications', () => {
  it('lists candidates, changes status, notifies the worker and reveals the number', async () => {
    const employer = await newEmployer();
    const id = await approvedJob(employer.accessToken);
    const worker = await newWorker();
    const applied = await call('post', `/jobs/${id}/apply`, worker.accessToken).send({ coverNote: 'Can join Monday' }).expect(201);
    const appId = applied.body.data.id;

    const jobs = await call('get', '/me/jobs', employer.accessToken).expect(200);
    expect(jobs.body.data[0].counts).toMatchObject({ applications: 1, newApplications: 1 });

    const list = await call('get', `/me/jobs/${id}/applications`, employer.accessToken).expect(200);
    expect(list.body.meta.counts).toMatchObject({ all: 1, applied: 1 });
    const candidate = list.body.data[0].candidate;
    expect(candidate).toMatchObject({ fullName: 'Kishan Rathod', experienceYears: 3, hasWhatsapp: true });
    expect(JSON.stringify(list.body)).not.toMatch(/98250|\+91/);

    const contact = await call('get', `/me/applications/${appId}/contact?channel=whatsapp`, employer.accessToken).expect(200);
    expect(contact.body.data).toMatchObject({ whatsapp: '+919825033333', status: 'viewed' });
    expect(contact.body.data.phone).toBe(worker.mobile);
    expect(await ContactLog.countDocuments({ from: employer.user.id })).toBe(1);

    const shortlisted = await call('patch', `/me/applications/${appId}/status`, employer.accessToken).send({ status: 'shortlisted' }).expect(200);
    expect(shortlisted.body.data.history.map((h) => h.status)).toEqual(['applied', 'viewed', 'shortlisted']);
    const note = await Notification.findOne({ user: worker.user.id, type: 'application.status' }).lean();
    expect(note.params).toMatchObject({ status: 'shortlisted', companyName: 'Shree Hari Embroidery' });

    const mine = await call('get', '/me/applications', worker.accessToken).expect(200);
    expect(mine.body.data[0].status).toBe('shortlisted');

    await call('patch', `/me/applications/${appId}/status`, employer.accessToken).send({ status: 'applied' }).expect(400);
    const other = await newEmployer();
    await call('patch', `/me/applications/${appId}/status`, other.accessToken).send({ status: 'hired' }).expect(404);
    await call('get', `/me/applications/${appId}/contact`, other.accessToken).expect(404);
  });

  it('hides withdrawn applications and refuses to change them', async () => {
    const employer = await newEmployer();
    const id = await approvedJob(employer.accessToken);
    const worker = await newWorker();
    const applied = await call('post', `/jobs/${id}/apply`, worker.accessToken).send({}).expect(201);
    await call('delete', `/me/applications/${applied.body.data.id}`, worker.accessToken).expect(200);

    const list = await call('get', `/me/jobs/${id}/applications`, employer.accessToken).expect(200);
    expect(list.body.data).toHaveLength(0);
    const res = await call('patch', `/me/applications/${applied.body.data.id}/status`, employer.accessToken).send({ status: 'hired' }).expect(409);
    expect(res.body.error.code).toBe('NOT_ALLOWED');
  });
});
