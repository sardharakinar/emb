const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { createAdmin } = require('../../src/services/admin-auth.service');
const notifyService = require('../../src/services/notify');
const { runScheduledTasks } = require('../../src/jobs/scheduler');
const {
  User,
  Job,
  JobCategory,
  Location,
  EmployerProfile,
  WorkerProfile,
  JobApplication,
  Notification,
  Report,
  JobAlert,
  SavedJob,
  Session,
  OtpVerification,
} = require('../../src/models');

const DAY = 24 * 60 * 60 * 1000;

let app;
let surat;
let varachha;
let kapodra;
let adajan;
let category;
let otherCategory;

const call = (method, url, token) => {
  const req = request(app)[method](`/api/v1${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

async function employerWithProfile() {
  const session = await loginUser(app, { role: 'employer' });
  const profile = await EmployerProfile.create({ user: session.user.id, companyName: 'Shree Hari Embroidery', city: surat._id });
  return { ...session, profile };
}

async function workerWithProfile(name = 'Ramesh Patel') {
  const session = await loginUser(app, { role: 'worker' });
  const profile = await WorkerProfile.create({ user: session.user.id, fullName: name, city: surat._id, isFresher: true });
  return { ...session, profile };
}

async function liveJob(employer, overrides = {}) {
  const now = new Date();
  return Job.create({
    employer: employer.profile._id,
    category: category._id,
    companyName: 'Shree Hari Embroidery',
    city: surat._id,
    area: varachha._id,
    title: 'Multi-head Machine Operator',
    salary: { min: 15000, max: 20000, paymentType: 'monthly' },
    jobType: 'full-time',
    description: 'Run multi-head machines for saree and lehenga work.',
    contactNumber: '+919825012345',
    status: 'approved',
    approvedAt: now,
    expiresAt: new Date(now.getTime() + 30 * DAY),
    ...overrides,
  });
}

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
  surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  varachha = await Location.findOne({ type: 'area', slug: 'varachha' }).lean();
  kapodra = await Location.findOne({ type: 'area', slug: 'kapodra' }).lean();
  adajan = await Location.findOne({ type: 'area', slug: 'adajan' }).lean();
  category = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
  otherCategory = await JobCategory.findOne({ slug: { $ne: category.slug } }).lean();
});

afterAll(async () => {
  await notifyService.drain();
  await stopDb();
});

describe('in-app notifications', () => {
  it('lists, counts and marks notifications as read, only for the owner', async () => {
    const worker = await loginUser(app, { role: 'worker' });
    const other = await loginUser(app, { role: 'worker' });
    await Notification.insertMany([
      { user: worker.user.id, type: 'application.status', messageKey: 'notifications.applicationStatus', params: { jobTitle: 'A' }, link: '/account/applications' },
      { user: worker.user.id, type: 'job.alert', messageKey: 'notifications.jobAlert', params: { jobTitle: 'B' }, link: '/job/b' },
      { user: other.user.id, type: 'job.alert', messageKey: 'notifications.jobAlert', params: { jobTitle: 'C' } },
    ]);

    const list = await call('get', '/me/notifications', worker.accessToken).expect(200);
    expect(list.headers['cache-control']).toBe('no-store');
    expect(list.body.data).toHaveLength(2);
    expect(list.body.meta).toMatchObject({ total: 2, unread: 2 });
    expect(list.body.data[0]).toMatchObject({ read: false, messageKey: expect.any(String) });

    const count = await call('get', '/me/notifications/unread-count', worker.accessToken).expect(200);
    expect(count.body.data.unread).toBe(2);

    const otherId = (await Notification.findOne({ user: other.user.id }).lean())._id;
    const one = await call('patch', '/me/notifications/read', worker.accessToken).send({ ids: [list.body.data[0].id, String(otherId)] }).expect(200);
    expect(one.body.data).toEqual({ updated: 1, unread: 1 });
    expect((await Notification.findById(otherId).lean()).readAt).toBeNull();

    const unreadOnly = await call('get', '/me/notifications?unread=true', worker.accessToken).expect(200);
    expect(unreadOnly.body.data).toHaveLength(1);

    const all = await call('patch', '/me/notifications/read', worker.accessToken).send({ all: true }).expect(200);
    expect(all.body.data).toEqual({ updated: 1, unread: 0 });

    await call('patch', '/me/notifications/read', worker.accessToken).send({ all: false }).expect(400);
    await call('get', '/me/notifications').expect(401);
  });

  it('sends WhatsApp and SMS only when the user turned them on', async () => {
    const employer = await employerWithProfile();
    const worker = await workerWithProfile('Suresh Rathod');
    const job = await liveJob(employer);

    const me = await call('get', '/auth/me', employer.accessToken).expect(200);
    expect(me.body.data.notifyChannels).toEqual({ whatsapp: true, sms: true });
    expect(me.body.data.user.notifyBy).toEqual({ whatsapp: false, sms: false });

    const before = notifyService.outbox.length;
    await call('post', `/jobs/${job._id}/apply`, worker.accessToken).send({}).expect(201);
    await notifyService.drain();
    expect(notifyService.outbox.length).toBe(before);

    const updated = await call('patch', '/auth/me', employer.accessToken).send({ notifyBy: { whatsapp: true } }).expect(200);
    expect(updated.body.data.user.notifyBy).toEqual({ whatsapp: true, sms: false });
    await call('patch', '/auth/me', employer.accessToken).send({ notifyBy: { email: true } }).expect(400);
    await call('patch', '/auth/me', employer.accessToken).send({ preferredLanguage: 'gu' }).expect(200);

    const second = await workerWithProfile('Mahesh Desai');
    await call('post', `/jobs/${job._id}/apply`, second.accessToken).send({}).expect(201);
    await notifyService.drain();
    const sent = notifyService.outbox.slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ channel: 'whatsapp', mobile: employer.mobile, language: 'gu', type: 'application.new' });
    expect(sent[0].text).toContain('Mahesh Desai');
    expect(sent[0].text).toContain('અરજી');
    expect(sent[0].link).toBe(`http://localhost:3000/gu/account/jobs/${job._id}/applications`);
  });
});

describe('reports from users', () => {
  it('lets a user report a job once, never their own, and tells them when it is resolved', async () => {
    const employer = await employerWithProfile();
    const job = await liveJob(employer);
    const worker = await workerWithProfile();

    const res = await call('post', '/reports', worker.accessToken)
      .send({ targetType: 'job', targetId: String(job._id), reason: 'asked-for-money', details: 'They asked for a 500 rupee joining fee.' })
      .expect(201);
    expect(res.body.data).toMatchObject({ targetType: 'job', reason: 'asked-for-money', status: 'open' });

    const again = await call('post', '/reports', worker.accessToken).send({ targetType: 'job', targetId: String(job._id), reason: 'fake-job' }).expect(409);
    expect(again.body.error.code).toBe('ALREADY_REPORTED');

    const own = await call('post', '/reports', employer.accessToken).send({ targetType: 'job', targetId: String(job._id), reason: 'spam' }).expect(409);
    expect(own.body.error.code).toBe('NOT_ALLOWED');

    await call('post', '/reports', worker.accessToken).send({ targetType: 'job', targetId: String(job._id), reason: 'other', details: 'bad' }).expect(400);
    await call('post', '/reports', worker.accessToken).send({ targetType: 'job', targetId: '64b000000000000000000000', reason: 'spam' }).expect(404);
    await call('post', '/reports').send({ targetType: 'job', targetId: String(job._id), reason: 'spam' }).expect(401);

    const admin = await createAdmin({ name: 'Mod Nine', email: 'mod9@example.com', password: 'Embroidery2026', role: 'moderator' });
    const login = await call('post', '/admin/auth/login').send({ email: admin.email, password: 'Embroidery2026' }).expect(200);
    await call('patch', `/admin/reports/${res.body.data.id}`, login.body.data.accessToken).send({ status: 'investigating' }).expect(200);
    expect(await Notification.countDocuments({ user: worker.user.id, type: 'report.resolved' })).toBe(0);
    await call('patch', `/admin/reports/${res.body.data.id}`, login.body.data.accessToken).send({ status: 'actioned', removeContent: true }).expect(200);
    await call('patch', `/admin/reports/${res.body.data.id}`, login.body.data.accessToken).send({ status: 'dismissed' }).expect(200);
    const notes = await Notification.find({ user: worker.user.id, type: 'report.resolved' }).lean();
    expect(notes).toHaveLength(1);
    expect(notes[0].params).toEqual({ targetType: 'job', outcome: 'actioned' });
  });

  it('reports a candidate by their profile id and stores the account id', async () => {
    const employer = await employerWithProfile();
    const worker = await workerWithProfile();
    const res = await call('post', '/reports', employer.accessToken)
      .send({ targetType: 'user', targetId: String(worker.profile._id), reason: 'abusive' })
      .expect(201);
    expect(res.body.data.targetId).toBe(worker.user.id);
    const self = await call('post', '/reports', worker.accessToken).send({ targetType: 'user', targetId: String(worker.profile._id), reason: 'spam' }).expect(409);
    expect(self.body.error.code).toBe('NOT_ALLOWED');
  });
});

describe('job alerts', () => {
  it('validates, limits and manages alerts for workers only', async () => {
    const worker = await loginUser(app, { role: 'worker' });
    const employer = await loginUser(app, { role: 'employer' });

    await call('get', '/me/job-alerts', employer.accessToken).expect(403);
    await call('post', '/me/job-alerts', worker.accessToken).send({}).expect(400);
    await call('post', '/me/job-alerts', worker.accessToken).send({ area: 'varachha' }).expect(400);
    await call('post', '/me/job-alerts', worker.accessToken).send({ city: 'nowhere' }).expect(400);

    const first = await call('post', '/me/job-alerts', worker.accessToken).send({ category: category.slug, city: 'surat', area: 'varachha' }).expect(201);
    expect(first.body.data).toMatchObject({ category: { slug: category.slug }, city: { slug: 'surat' }, area: { slug: 'varachha' }, isActive: true });
    await call('post', '/me/job-alerts', worker.accessToken).send({ category: category.slug, city: 'surat', area: 'varachha' }).expect(409);

    for (const jobType of ['part-time', 'freelance', 'contract', 'per-design']) {
      await call('post', '/me/job-alerts', worker.accessToken).send({ city: 'surat', jobType }).expect(201);
    }
    const sixth = await call('post', '/me/job-alerts', worker.accessToken).send({ city: 'surat', jobType: 'full-time' }).expect(409);
    expect(sixth.body.error.code).toBe('LIMIT_REACHED');

    const list = await call('get', '/me/job-alerts', worker.accessToken).expect(200);
    expect(list.body.data).toHaveLength(5);
    expect(list.body.meta.limit).toBe(5);

    const paused = await call('patch', `/me/job-alerts/${first.body.data.id}`, worker.accessToken).send({ isActive: false }).expect(200);
    expect(paused.body.data.isActive).toBe(false);
    const other = await loginUser(app, { role: 'worker' });
    await call('delete', `/me/job-alerts/${first.body.data.id}`, other.accessToken).expect(404);
    await call('delete', `/me/job-alerts/${first.body.data.id}`, worker.accessToken).expect(200);
  });

  it('notifies matching workers once per new job, within the daily cap', async () => {
    await Job.updateMany({}, { $set: { alertsSentAt: new Date() } });
    const employer = await employerWithProfile();
    const match = await loginUser(app, { role: 'worker' });
    const cityOnly = await loginUser(app, { role: 'worker' });
    const wrongCategory = await loginUser(app, { role: 'worker' });
    const paused = await loginUser(app, { role: 'worker' });
    const created = new Date(Date.now() - DAY);
    await JobAlert.create([
      { user: match.user.id, category: category._id, city: surat._id, area: varachha._id, createdAt: created },
      { user: match.user.id, city: surat._id, createdAt: created },
      { user: cityOnly.user.id, city: surat._id, jobType: 'full-time', createdAt: created },
      { user: wrongCategory.user.id, category: otherCategory._id, createdAt: created },
      { user: paused.user.id, city: surat._id, isActive: false, createdAt: created },
    ]);
    const job = await liveJob(employer, { title: 'Zardosi Karigar' });

    const result = await runScheduledTasks();
    expect(result.alerts).toBe(2);
    const sent = await Notification.find({ type: 'job.alert', 'params.jobTitle': 'Zardosi Karigar' }).lean();
    expect(sent.map((n) => String(n.user)).sort()).toEqual([match.user.id, cityOnly.user.id].sort());
    expect(sent[0]).toMatchObject({ link: `/job/${job.slug}`, params: { companyName: 'Shree Hari Embroidery', place: { en: 'Varachha' } } });
    expect((await Job.findById(job._id).lean()).alertsSentAt).toBeInstanceOf(Date);

    expect((await runScheduledTasks()).alerts).toBe(0);

    const capped = await loginUser(app, { role: 'worker' });
    await JobAlert.create({ user: capped.user.id, city: surat._id, createdAt: created });
    await Notification.insertMany(Array.from({ length: 10 }, () => ({ user: capped.user.id, type: 'job.alert', messageKey: 'notifications.jobAlert' })));
    await liveJob(employer, { title: 'Hand Work Karigar' });
    await runScheduledTasks();
    expect(await Notification.countDocuments({ user: capped.user.id, 'params.jobTitle': 'Hand Work Karigar' })).toBe(0);
    expect(await Notification.countDocuments({ user: match.user.id, 'params.jobTitle': 'Hand Work Karigar' })).toBe(1);
  });

  it('does not alert for jobs approved before the alert was made', async () => {
    await Job.updateMany({}, { $set: { alertsSentAt: new Date() } });
    const employer = await employerWithProfile();
    const worker = await loginUser(app, { role: 'worker' });
    await liveJob(employer, { title: 'Old Job Title', approvedAt: new Date(Date.now() - 2 * DAY) });
    await JobAlert.create({ user: worker.user.id, city: surat._id });
    await runScheduledTasks();
    expect(await Notification.countDocuments({ user: worker.user.id, type: 'job.alert' })).toBe(0);
  });
});

describe('job expiry notices', () => {
  it('warns three days before expiry once, notifies on expiry, and resets on renew', async () => {
    const employer = await employerWithProfile();
    const soon = await liveJob(employer, { title: 'Expiring Soon Job', expiresAt: new Date(Date.now() + 2 * DAY) });
    await liveJob(employer, { title: 'Far Future Job' });

    await runScheduledTasks();
    await runScheduledTasks();
    const warnings = await Notification.find({ user: employer.user.id, type: 'job.expiring' }).lean();
    expect(warnings).toHaveLength(1);
    expect(warnings[0].params).toEqual({ jobTitle: 'Expiring Soon Job', days: 2 });

    await Job.updateOne({ _id: soon._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await runScheduledTasks();
    expect(await Notification.countDocuments({ user: employer.user.id, type: 'job.expired' })).toBe(1);
    expect((await Job.findById(soon._id).lean()).status).toBe('expired');

    await call('post', `/me/jobs/${soon._id}/renew`, employer.accessToken).expect(200);
    expect((await Job.findById(soon._id).lean()).expiryNoticeAt).toBeUndefined();
  });
});

describe('nearby search', () => {
  it('includes jobs from areas within the radius of the chosen area', async () => {
    const employer = await employerWithProfile();
    const tag = 'Nearbytest';
    await liveJob(employer, { title: `${tag} Varachha`, area: varachha._id });
    await liveJob(employer, { title: `${tag} Kapodra`, area: kapodra._id });
    await liveJob(employer, { title: `${tag} Adajan`, area: adajan._id });

    const exact = await call('get', `/jobs?q=${tag}&city=surat&area=varachha`).expect(200);
    expect(exact.body.data.map((j) => j.title)).toEqual([`${tag} Varachha`]);

    const near = await call('get', `/jobs?q=${tag}&city=surat&area=varachha&radiusKm=3`).expect(200);
    expect(near.body.data.map((j) => j.title).sort()).toEqual([`${tag} Kapodra`, `${tag} Varachha`]);
    expect(near.body.meta.nearby).toMatchObject({ radiusKm: 3, available: true });
    expect(near.body.meta.nearby.areas.map((a) => a.slug)).toEqual(expect.arrayContaining(['varachha', 'kapodra']));

    const wide = await call('get', `/jobs?q=${tag}&city=surat&area=varachha&radiusKm=10`).expect(200);
    expect(wide.body.data).toHaveLength(3);

    await call('get', `/jobs?q=${tag}&city=surat&radiusKm=5`).expect(400);
    await call('get', `/jobs?q=${tag}&city=surat&area=varachha&radiusKm=99`).expect(400);

    await Location.updateOne({ _id: kapodra._id }, { $unset: { point: 1 } });
    const unmapped = await call('get', `/jobs?q=${tag}&city=surat&area=kapodra&radiusKm=5`).expect(200);
    expect(unmapped.body.meta.nearby).toEqual({ radiusKm: 5, available: false, areas: [] });
    expect(unmapped.body.data.map((j) => j.title)).toEqual([`${tag} Kapodra`]);
    await Location.updateOne({ _id: kapodra._id }, { $set: { point: { type: 'Point', coordinates: [72.871, 21.219] } } });
  });
});

describe('account deletion', () => {
  it('needs typed confirmation, then removes the account and frees the mobile number', async () => {
    const worker = await workerWithProfile('Delete Me');
    const employer = await employerWithProfile();
    const job = await liveJob(employer);
    await call('post', `/jobs/${job._id}/apply`, worker.accessToken).send({}).expect(201);
    await SavedJob.create({ user: worker.user.id, job: job._id });
    await JobAlert.create({ user: worker.user.id, city: surat._id });

    await call('post', '/me/account/delete', worker.accessToken).send({ confirm: 'delete' }).expect(400);
    const res = await call('post', '/me/account/delete', worker.accessToken).send({ confirm: 'DELETE' }).expect(200);
    expect(res.body.data).toMatchObject({ deleted: true, applicationsWithdrawn: 1 });
    expect(res.headers['set-cookie'].join(';')).toContain('ej_rt=;');

    await call('get', '/auth/me', worker.accessToken).expect(401);
    expect(await User.findById(worker.user.id).lean()).toBeNull();
    expect(await WorkerProfile.findOne({ user: worker.user.id }).lean()).toBeNull();
    expect((await JobApplication.findOne({ job: job._id }).lean()).status).toBe('withdrawn');
    expect(await SavedJob.countDocuments({ user: worker.user.id })).toBe(0);
    expect(await JobAlert.countDocuments({ user: worker.user.id })).toBe(0);
    expect(await Session.countDocuments({ subject: worker.user.id, revokedAt: null })).toBe(0);

    const list = await call('get', `/me/jobs/${job._id}/applications`, employer.accessToken).expect(200);
    expect(list.body.data).toHaveLength(0);

    await OtpVerification.deleteMany({});
    const again = await loginUser(app, { mobile: worker.mobile, role: 'worker' });
    expect(again.res.body.data.isNewUser).toBe(true);
  });

  it('closes an employer’s live jobs', async () => {
    const employer = await employerWithProfile();
    const job = await liveJob(employer);
    const res = await call('post', '/me/account/delete', employer.accessToken).send({ confirm: 'DELETE' }).expect(200);
    expect(res.body.data.jobsClosed).toBe(1);
    expect((await Job.findById(job._id).lean()).status).toBe('closed');
    await call('get', `/jobs/${job.slug}`).expect(200);
  });
});
