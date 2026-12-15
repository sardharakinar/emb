const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { createAdmin } = require('../../src/services/admin-auth.service');
const {
  Job,
  JobCategory,
  Location,
  MasterData,
  EmployerProfile,
  WorkerProfile,
  DesignerProfile,
  PortfolioFile,
  Notification,
  Report,
  User,
  Session,
  AuditLog,
  AdminUser,
} = require('../../src/models');

const PASSWORD = 'Embroidery2026';
let app;
let surat;
let varachha;
let category;
let n = 0;
const tokens = {};
const admins = {};

const call = (method, url, token) => {
  const req = request(app)[method](`/api/v1${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

async function adminSession(role) {
  n += 1;
  const admin = await createAdmin({ name: `${role} ${n}`, email: `${role}${n}@example.com`, password: PASSWORD, role });
  const res = await call('post', '/admin/auth/login').send({ email: admin.email, password: PASSWORD }).expect(200);
  return { admin, token: res.body.data.accessToken };
}

const companyBody = () => ({
  companyName: 'Shree Hari Embroidery',
  ownerName: 'Mahesh Desai',
  gstNumber: null,
  address: 'Plot 12, Hirabaug',
  city: String(surat._id),
  area: String(varachha._id),
  machineCount: 8,
  products: ['saree'],
  about: 'Multi-head machine workshop for sarees.',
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

async function newEmployer() {
  const session = await loginUser(app, { role: 'employer' });
  await call('put', '/me/employer-profile', session.accessToken).send(companyBody()).expect(201);
  return session;
}

async function newWorker(name = 'Kishan Rathod') {
  const session = await loginUser(app, { role: 'worker' });
  await call('put', '/me/worker-profile', session.accessToken)
    .send({
      fullName: name,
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

async function pendingJob(token, overrides = {}) {
  const created = await call('post', '/me/jobs', token).send(jobBody(overrides)).expect(201);
  const id = created.body.data.id;
  await call('post', `/me/jobs/${id}/submit`, token).expect(200);
  return id;
}

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
  surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  varachha = await Location.findOne({ type: 'area', slug: 'varachha' }).lean();
  category = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
  for (const role of ['super-admin', 'moderator', 'support']) {
    const s = await adminSession(role);
    tokens[role] = s.token;
    admins[role] = s.admin;
  }
});

afterAll(stopDb);

describe('admin access', () => {
  it('needs an admin token, not a user token', async () => {
    await call('get', '/admin/dashboard').expect(401);
    const user = await loginUser(app, { role: 'worker' });
    await call('get', '/admin/dashboard', user.accessToken).expect(401);
  });

  it('checks permissions on the server for every role', async () => {
    await call('get', '/admin/dashboard', tokens.support).expect(200);
    await call('get', '/admin/users', tokens.support).expect(200);
    const denied = await call('get', '/admin/settings', tokens.support).expect(403);
    expect(denied.body.success).toBe(false);
    await call('get', '/admin/categories', tokens.support).expect(403);
    await call('get', '/admin/files', tokens.support).expect(403);
    await call('get', '/admin/categories', tokens.moderator).expect(200);
    await call('get', '/admin/admins', tokens.moderator).expect(403);
    await call('get', '/admin/audit-logs', tokens.moderator).expect(403);
    await call('get', '/admin/admins', tokens['super-admin']).expect(200);
  });

  it('gives extra permissions on top of the role', async () => {
    const s = await adminSession('support');
    await call('get', '/admin/audit-logs', s.token).expect(403);
    await call('patch', `/admin/admins/${s.admin.id}`, tokens['super-admin']).send({ permissions: ['audit.view'] }).expect(200);
    const relog = await call('post', '/admin/auth/login').send({ email: s.admin.email, password: PASSWORD }).expect(200);
    await call('get', '/admin/audit-logs', relog.body.data.accessToken).expect(200);
  });

  it('sends no-store on admin responses', async () => {
    const res = await call('get', '/admin/dashboard', tokens.support).expect(200);
    expect(res.headers['cache-control']).toMatch(/no-store/);
  });
});

describe('dashboard', () => {
  it('returns counts, queues and a 14 day trend', async () => {
    const employer = await newEmployer();
    await pendingJob(employer.accessToken, { title: 'Dashboard Queue Job' });
    const res = await call('get', '/admin/dashboard', tokens.support).expect(200);
    const d = res.body.data;
    expect(d.users.employer).toBeGreaterThanOrEqual(1);
    expect(d.queues.pendingJobs).toBeGreaterThanOrEqual(1);
    expect(d.signupTrend).toHaveLength(14);
    expect(d.signupTrend[13].employer).toBeGreaterThanOrEqual(1);
    expect(d.recentJobs.some((j) => j.title === 'Dashboard Queue Job')).toBe(true);
    expect(d.jobs).toHaveProperty('total');
  });
});

describe('users', () => {
  it('searches by mobile digits and by name', async () => {
    const worker = await newWorker('Bhavesh Searchable');
    const digits = worker.mobile.slice(-6);
    const byMobile = await call('get', `/admin/users?q=${digits}`, tokens.support).expect(200);
    expect(byMobile.body.data.map((u) => u.id)).toContain(worker.user.id);
    const byName = await call('get', '/admin/users?q=searchable&role=worker', tokens.support).expect(200);
    expect(byName.body.data).toHaveLength(1);
    expect(byName.body.data[0]).toMatchObject({ name: 'Bhavesh Searchable', hasProfile: true, verified: false });
    expect(byName.body.meta.total).toBe(1);
  });

  it('shows details for a worker and an employer', async () => {
    const worker = await newWorker();
    const w = await call('get', `/admin/users/${worker.user.id}`, tokens.support).expect(200);
    expect(w.body.data.worker.fullName).toBe('Kishan Rathod');
    expect(w.body.data.counts).toMatchObject({ applications: 0 });
    const employer = await newEmployer();
    const e = await call('get', `/admin/users/${employer.user.id}`, tokens.support).expect(200);
    expect(e.body.data.employer.companyName).toBe('Shree Hari Embroidery');
    expect(e.body.data.counts.jobs).toHaveProperty('pending');
    await call('get', '/admin/users/64b000000000000000000000', tokens.support).expect(404);
  });

  it('blocks a user, ends their sessions and closes their live jobs, then unblocks', async () => {
    const employer = await newEmployer();
    const jobId = await pendingJob(employer.accessToken);
    await call('patch', `/admin/users/${employer.user.id}/status`, tokens.support).send({ status: 'blocked' }).expect(403);
    const res = await call('patch', `/admin/users/${employer.user.id}/status`, tokens.moderator).send({ status: 'blocked', reason: 'Asked workers for money' }).expect(200);
    expect(res.body.data.status).toBe('blocked');
    expect((await Job.findById(jobId).lean()).status).toBe('closed');
    expect(await Session.countDocuments({ subject: employer.user.id, revokedAt: null })).toBe(0);
    await call('get', '/me/employer-profile', employer.accessToken).expect(403);
    const log = await AuditLog.findOne({ action: 'user.block', entityId: employer.user.id }).lean();
    expect(log.after).toMatchObject({ status: 'blocked', reason: 'Asked workers for money', jobsClosed: 1 });

    await call('patch', `/admin/users/${employer.user.id}/status`, tokens.moderator).send({ status: 'active' }).expect(200);
    expect((await User.findById(employer.user.id).lean()).status).toBe('active');
  });

  it('verifies an employer with a notification and a worker with the designer profile', async () => {
    const employer = await newEmployer();
    const res = await call('patch', `/admin/users/${employer.user.id}/verify`, tokens.moderator).send({ verified: true, note: 'GST checked' }).expect(200);
    expect(res.body.data.employer.verification).toMatchObject({ status: 'verified', note: 'GST checked' });
    expect(await Notification.exists({ user: employer.user.id, type: 'company.verified' })).toBeTruthy();

    const worker = await newWorker();
    const workerProfile = await WorkerProfile.findOne({ user: worker.user.id }).lean();
    await DesignerProfile.create({ user: worker.user.id, worker: workerProfile._id, city: surat._id, designCategories: ['punching'], software: [], products: [] });
    await call('patch', `/admin/users/${worker.user.id}/verify`, tokens.moderator).send({ verified: true }).expect(200);
    expect((await WorkerProfile.findOne({ user: worker.user.id }).lean()).isVerified).toBe(true);
    expect((await DesignerProfile.findOne({ user: worker.user.id }).lean()).isVerified).toBe(true);

    const bare = await loginUser(app, { role: 'worker' });
    await call('patch', `/admin/users/${bare.user.id}/verify`, tokens.moderator).send({ verified: true }).expect(409);
  });
});

describe('jobs', () => {
  it('lists the pending queue and approves a job with a notification', async () => {
    const employer = await newEmployer();
    const id = await pendingJob(employer.accessToken, { title: 'Approve Me Operator' });
    const queue = await call('get', '/admin/jobs?status=pending&q=approve%20me', tokens.support).expect(200);
    expect(queue.body.data).toHaveLength(1);
    expect(queue.body.data[0].employer.companyName).toBe('Shree Hari Embroidery');

    await call('post', `/admin/jobs/${id}/approve`, tokens.support).expect(403);
    const res = await call('post', `/admin/jobs/${id}/approve`, tokens.moderator).expect(200);
    expect(res.body.data.status).toBe('approved');
    expect(new Date(res.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(await Notification.exists({ user: employer.user.id, type: 'job.approved' })).toBeTruthy();
    await call('get', `/jobs/${res.body.data.slug}`).expect(200);
    await call('post', `/admin/jobs/${id}/approve`, tokens.moderator).expect(409);
  });

  it('rejects with a reason the employer can see', async () => {
    const employer = await newEmployer();
    const id = await pendingJob(employer.accessToken);
    const short = await call('post', `/admin/jobs/${id}/reject`, tokens.moderator).send({ reason: 'no' }).expect(400);
    expect(short.body.error.details[0].field).toBe('reason');
    const res = await call('post', `/admin/jobs/${id}/reject`, tokens.moderator).send({ reason: 'Salary looks wrong, please check' }).expect(200);
    expect(res.body.data).toMatchObject({ status: 'rejected', rejectionReason: 'Salary looks wrong, please check' });
    const mine = await call('get', `/me/jobs/${id}`, employer.accessToken).expect(200);
    expect(mine.body.data.rejectionReason).toBe('Salary looks wrong, please check');
    expect(await Notification.exists({ user: employer.user.id, type: 'job.rejected' })).toBeTruthy();
  });

  it('features only live jobs, then edits, closes and deletes', async () => {
    const employer = await newEmployer();
    const id = await pendingJob(employer.accessToken, { title: 'Feature Me Operator' });
    await call('post', `/admin/jobs/${id}/feature`, tokens.moderator).send({ featured: true }).expect(409);
    await call('post', `/admin/jobs/${id}/approve`, tokens.moderator).expect(200);
    const featured = await call('post', `/admin/jobs/${id}/feature`, tokens.moderator).send({ featured: true, days: 3 }).expect(200);
    expect(featured.body.data.isFeatured).toBe(true);
    const list = await call('get', '/admin/jobs?featured=true', tokens.support).expect(200);
    expect(list.body.data.map((j) => j.id)).toContain(id);

    const edited = await call('put', `/admin/jobs/${id}`, tokens.moderator).send(jobBody({ title: 'Feature Me Operator Day Shift', vacancies: 4 })).expect(200);
    expect(edited.body.data).toMatchObject({ title: 'Feature Me Operator Day Shift', vacancies: 4, status: 'approved' });
    await call('put', `/admin/jobs/${id}`, tokens.moderator).send(jobBody({ category: '64b000000000000000000000' })).expect(400);

    const closed = await call('post', `/admin/jobs/${id}/close`, tokens.moderator).expect(200);
    expect(closed.body.data.status).toBe('closed');
    await call('post', `/admin/jobs/${id}/close`, tokens.moderator).expect(409);

    await call('delete', `/admin/jobs/${id}`, tokens.moderator).expect(403);
    await call('delete', `/admin/jobs/${id}`, tokens['super-admin']).expect(200);
    await call('get', `/admin/jobs/${id}`, tokens.support).expect(404);
    const actions = (await AuditLog.find({ entityId: id }).lean()).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['job.approve', 'job.feature', 'job.edit', 'job.close', 'job.delete']));
  });

  it('lists jobs past their expiry date as expired', async () => {
    const employer = await newEmployer();
    const id = await pendingJob(employer.accessToken, { title: 'Old Expired Operator' });
    await call('post', `/admin/jobs/${id}/approve`, tokens.moderator).expect(200);
    await Job.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await call('get', '/admin/jobs?status=expired&q=old%20expired', tokens.support).expect(200);
    expect(expired.body.data[0]).toMatchObject({ id, status: 'expired' });
    const live = await call('get', '/admin/jobs?status=approved&q=old%20expired', tokens.support).expect(200);
    expect(live.body.data).toHaveLength(0);
  });
});

describe('designers and image moderation', () => {
  it('verifies, hides and features a designer', async () => {
    const worker = await newWorker('Hetal Designer');
    const profile = await WorkerProfile.findOne({ user: worker.user.id }).lean();
    const designer = await DesignerProfile.create({ user: worker.user.id, worker: profile._id, city: surat._id, designCategories: ['punching'], software: [], products: [], isListed: true });
    const list = await call('get', '/admin/designers?q=hetal', tokens.support).expect(200);
    expect(list.body.data[0]).toMatchObject({ id: String(designer._id), name: 'Hetal Designer', isVerified: false });

    await call('patch', `/admin/designers/${designer._id}`, tokens.moderator).send({}).expect(400);
    const res = await call('patch', `/admin/designers/${designer._id}`, tokens.moderator).send({ isVerified: true, featured: true, featuredDays: 5 }).expect(200);
    expect(res.body.data).toMatchObject({ isVerified: true, isFeatured: true });
    expect((await WorkerProfile.findById(profile._id).lean()).isVerified).toBe(true);
    const hidden = await call('patch', `/admin/designers/${designer._id}`, tokens.moderator).send({ isListed: false }).expect(200);
    expect(hidden.body.data.isListed).toBe(false);
  });

  it('approves and removes uploaded images', async () => {
    const worker = await newWorker();
    const file = (key) => PortfolioFile.create({ owner: worker.user.id, kind: 'portfolio', r2Key: `test/${key}.jpg`, url: `http://x/${key}.jpg`, mimeType: 'image/jpeg', sizeBytes: 100 });
    const good = await file(`good-${Date.now()}`);
    const bad = await file(`bad-${Date.now()}`);
    await WorkerProfile.updateOne({ user: worker.user.id }, { $set: { portfolio: [good._id, bad._id] } });

    const queue = await call('get', '/admin/files', tokens.moderator).expect(200);
    expect(queue.body.meta.pendingByKind.portfolio).toBeGreaterThanOrEqual(2);
    expect(queue.body.data.find((f) => f.id === String(bad._id)).owner.name).toBe('Kishan Rathod');

    await call('patch', `/admin/files/${good._id}`, tokens.moderator).send({ moderation: 'approved' }).expect(200);
    await call('patch', `/admin/files/${bad._id}`, tokens.moderator).send({ moderation: 'removed' }).expect(200);
    const profile = await WorkerProfile.findOne({ user: worker.user.id }).lean();
    expect(profile.portfolio.map(String)).toEqual([String(good._id)]);
    expect(await PortfolioFile.findById(bad._id)).toBeNull();
    expect((await PortfolioFile.findById(good._id).lean()).moderation).toBe('approved');
  });
});

describe('master data', () => {
  it('creates and updates a category in three languages but keeps the slug', async () => {
    const created = await call('post', '/admin/categories', tokens.moderator)
      .send({ name: { en: 'Sequins Work', hi: 'सीक्विन वर्क', gu: '' }, slug: 'sequins-work', sortOrder: 50 })
      .expect(201);
    expect(created.body.data).toMatchObject({ slug: 'sequins-work', name: { en: 'Sequins Work', hi: 'सीक्विन वर्क', gu: null }, isActive: true });
    await call('post', '/admin/categories', tokens.moderator).send({ name: { en: 'Again' }, slug: 'sequins-work' }).expect(409);
    await call('post', '/admin/categories', tokens.moderator).send({ name: { en: 'Bad' }, slug: 'Bad Slug' }).expect(400);
    const id = created.body.data.id;
    const locked = await call('put', `/admin/categories/${id}`, tokens.moderator).send({ name: { en: 'Sequins' }, slug: 'sequins' }).expect(400);
    expect(locked.body.error.details[0].field).toBe('slug');
    const updated = await call('put', `/admin/categories/${id}`, tokens.moderator).send({ name: { en: 'Sequins Work', gu: 'સિક્વિન' }, slug: 'sequins-work', isActive: false }).expect(200);
    expect(updated.body.data).toMatchObject({ isActive: false, name: { gu: 'સિક્વિન', hi: null } });
    await call('delete', `/admin/categories/${id}`, tokens.moderator).expect(200);
    expect(await JobCategory.findById(id)).toBeNull();
  });

  it('refuses to delete a category that is in use', async () => {
    const res = await call('delete', `/admin/categories/${category._id}`, tokens.moderator).expect(409);
    expect(res.body.error.code).toBe('NOT_ALLOWED');
  });

  it('manages locations under a parent and protects used ones', async () => {
    const created = await call('post', '/admin/locations', tokens.moderator)
      .send({ type: 'area', name: { en: 'Test Nagar' }, slug: 'test-nagar', parent: String(surat._id) })
      .expect(201);
    expect(created.body.data.parent).toBe(String(surat._id));
    await call('post', '/admin/locations', tokens.moderator).send({ type: 'area', name: { en: 'Test Nagar' }, slug: 'test-nagar', parent: String(surat._id) }).expect(409);
    const areas = await call('get', `/admin/locations?type=area&parent=${surat._id}&q=test`, tokens.moderator).expect(200);
    expect(areas.body.data.map((l) => l.slug)).toEqual(['test-nagar']);
    const cities = await call('get', '/admin/locations?type=city&q=surat', tokens.moderator).expect(200);
    expect(cities.body.data[0].children).toBeGreaterThanOrEqual(2);
    await call('put', `/admin/locations/${created.body.data.id}`, tokens.moderator).send({ type: 'city', name: { en: 'Test Nagar' }, slug: 'test-nagar', parent: String(surat._id) }).expect(400);
    await call('delete', `/admin/locations/${created.body.data.id}`, tokens.moderator).expect(200);
    await call('delete', `/admin/locations/${surat._id}`, tokens.moderator).expect(409);
    await call('delete', `/admin/locations/${varachha._id}`, tokens.moderator).expect(409);
  });

  it('manages skills and other lists and protects used ones', async () => {
    const created = await call('post', '/admin/master-data', tokens.moderator).send({ type: 'skill', name: { en: 'Laser Cutting' }, slug: 'laser-cutting' }).expect(201);
    const skills = await call('get', '/admin/master-data?type=skill', tokens.moderator).expect(200);
    expect(skills.body.data.map((s) => s.slug)).toContain('laser-cutting');
    expect(skills.body.data.every((s) => s.type === 'skill')).toBe(true);
    await call('put', `/admin/master-data/${created.body.data.id}`, tokens.moderator).send({ type: 'software', name: { en: 'Laser' }, slug: 'laser-cutting' }).expect(400);
    await call('delete', `/admin/master-data/${created.body.data.id}`, tokens.moderator).expect(200);
    const used = await MasterData.findOne({ type: 'skill', slug: 'multi-head-machine' }).lean();
    await call('delete', `/admin/master-data/${used._id}`, tokens.moderator).expect(409);
  });
});

describe('reports', () => {
  it('investigates and actions a job report: removes the job and blocks the owner', async () => {
    const employer = await newEmployer();
    const jobId = await pendingJob(employer.accessToken, { title: 'Reported Operator' });
    await call('post', `/admin/jobs/${jobId}/approve`, tokens.moderator).expect(200);
    const reporterA = await loginUser(app, { role: 'worker' });
    const reporterB = await loginUser(app, { role: 'worker' });
    const report = await Report.create({ reporter: reporterA.user.id, targetType: 'job', targetId: jobId, reason: 'asked-for-money', details: 'Asked 500 rupees for joining' });
    await Report.create({ reporter: reporterB.user.id, targetType: 'job', targetId: jobId, reason: 'fake-job' });

    const list = await call('get', '/admin/reports?status=open', tokens.support).expect(200);
    expect(list.body.meta.counts.open).toBeGreaterThanOrEqual(2);
    const one = await call('get', `/admin/reports/${report._id}`, tokens.support).expect(200);
    expect(one.body.data).toMatchObject({ otherReportsOnTarget: 1, target: { exists: true, status: 'approved', ownerUserId: employer.user.id } });

    await call('patch', `/admin/reports/${report._id}`, tokens.support).send({ status: 'investigating' }).expect(403);
    await call('patch', `/admin/reports/${report._id}`, tokens.moderator).send({ status: 'investigating', action: 'Called the employer' }).expect(200);
    const done = await call('patch', `/admin/reports/${report._id}`, tokens.moderator)
      .send({ status: 'actioned', action: 'Confirmed by two workers', removeContent: true, blockUser: true })
      .expect(200);
    expect(done.body.data.status).toBe('actioned');
    expect(done.body.data.action).toBe('Confirmed by two workers; job rejected; user blocked');
    expect(done.body.data.handledBy.name).toBe(admins.moderator.name);
    expect(done.body.data.resolvedAt).not.toBeNull();
    expect((await User.findById(employer.user.id).lean()).status).toBe('blocked');
    await call('get', `/jobs/${(await Job.findById(jobId).lean()).slug}`).expect(404);
  });

  it('refuses to remove content for a user report', async () => {
    const target = await loginUser(app, { role: 'employer' });
    const reporter = await loginUser(app, { role: 'worker' });
    const report = await Report.create({ reporter: reporter.user.id, targetType: 'user', targetId: target.user.id, reason: 'abusive' });
    await call('patch', `/admin/reports/${report._id}`, tokens.moderator).send({ status: 'actioned', removeContent: true }).expect(409);
    const dismissed = await call('patch', `/admin/reports/${report._id}`, tokens.moderator).send({ status: 'dismissed', action: 'No proof' }).expect(200);
    expect(dismissed.body.data).toMatchObject({ status: 'dismissed', action: 'No proof' });
  });
});

describe('settings', () => {
  const settings = (overrides = {}) => ({
    siteName: 'Embroidery Jobs',
    logoUrl: '',
    theme: { primary: '#142D4E', secondary: '#0D9488', accent: '#F59E0B' },
    contact: { phone: '98250 00000', email: 'help@example.com', whatsapp: null, address: 'Surat' },
    seo: { title: 'Embroidery jobs in Surat', description: null, ogImageUrl: null },
    languages: { enabled: ['en', 'hi', 'gu'], default: 'gu' },
    jobExpiryDays: 45,
    autoApproveVerifiedEmployers: true,
    ...overrides,
  });

  it('reads and updates settings and the public site sees them', async () => {
    await call('put', '/admin/settings', tokens.moderator).send(settings()).expect(403);
    const res = await call('put', '/admin/settings', tokens['super-admin']).send(settings()).expect(200);
    expect(res.body.data).toMatchObject({ jobExpiryDays: 45, languages: { default: 'gu' }, logoUrl: null, contact: { whatsapp: null } });
    const read = await call('get', '/admin/settings', tokens['super-admin']).expect(200);
    expect(read.body.data.seo.title).toBe('Embroidery jobs in Surat');
    const pub = await call('get', '/settings/public').expect(200);
    expect(pub.body.data.languages.default).toBe('gu');
  });

  it('rejects a default language that is not enabled and a bad colour', async () => {
    const lang = await call('put', '/admin/settings', tokens['super-admin']).send(settings({ languages: { enabled: ['en'], default: 'hi' } })).expect(400);
    expect(lang.body.error.details[0].field).toBe('languages.default');
    await call('put', '/admin/settings', tokens['super-admin']).send(settings({ theme: { primary: 'blue', secondary: '#0D9488', accent: '#F59E0B' } })).expect(400);
  });
});

describe('admins and audit log', () => {
  it('creates an admin with a strong password only', async () => {
    const weak = await call('post', '/admin/admins', tokens['super-admin']).send({ name: 'New Mod', email: 'newmod@example.com', role: 'moderator', password: 'abcdefghijk' }).expect(400);
    expect(weak.body.error.details[0].field).toBe('password');
    const res = await call('post', '/admin/admins', tokens['super-admin'])
      .send({ name: 'New Mod', email: 'NewMod@example.com', role: 'moderator', permissions: ['audit.view'], password: 'Moderator2026' })
      .expect(201);
    expect(res.body.data).toMatchObject({ email: 'newmod@example.com', role: 'moderator', extraPermissions: ['audit.view'] });
    expect(res.body.data.permissions).toContain('audit.view');
    expect(res.body.data).not.toHaveProperty('passwordHash');
    await call('post', '/admin/admins', tokens['super-admin']).send({ name: 'Dup', email: 'newmod@example.com', role: 'support', password: 'Moderator2026' }).expect(409);
    await call('post', '/admin/auth/login').send({ email: 'newmod@example.com', password: 'Moderator2026' }).expect(200);
  });

  it('blocks an admin and ends their sessions', async () => {
    const s = await adminSession('moderator');
    await call('patch', `/admin/admins/${s.admin.id}`, tokens['super-admin']).send({ status: 'blocked' }).expect(200);
    await call('get', '/admin/dashboard', s.token).expect(401);
    await call('post', '/admin/auth/login').send({ email: s.admin.email, password: PASSWORD }).expect(403);
    await call('patch', `/admin/admins/${s.admin.id}`, tokens['super-admin']).send({ status: 'active' }).expect(200);
    await call('post', '/admin/auth/login').send({ email: s.admin.email, password: PASSWORD }).expect(200);
  });

  it('resets another admin password but not your own', async () => {
    const s = await adminSession('support');
    await call('post', `/admin/admins/${s.admin.id}/password`, tokens['super-admin']).send({ password: 'NewSupport2026' }).expect(200);
    await call('post', '/admin/auth/login').send({ email: s.admin.email, password: PASSWORD }).expect(401);
    await call('post', '/admin/auth/login').send({ email: s.admin.email, password: 'NewSupport2026' }).expect(200);
    await call('post', `/admin/admins/${admins['super-admin'].id}/password`, tokens['super-admin']).send({ password: 'Another2026x' }).expect(409);
  });

  it('keeps at least one active super admin and stops self changes', async () => {
    await call('patch', `/admin/admins/${admins['super-admin'].id}`, tokens['super-admin']).send({ role: 'support' }).expect(409);
    await call('patch', `/admin/admins/${admins['super-admin'].id}`, tokens['super-admin']).send({ status: 'blocked' }).expect(409);
    await call('patch', `/admin/admins/${admins['super-admin'].id}`, tokens['super-admin']).send({ name: 'Owner' }).expect(200);
    const other = await adminSession('super-admin');
    await call('patch', `/admin/admins/${other.admin.id}`, tokens['super-admin']).send({ status: 'blocked' }).expect(200);
    await AdminUser.updateMany({ role: 'super-admin', _id: { $ne: admins['super-admin'].id } }, { $set: { status: 'blocked' } });
    const helper = await adminSession('support');
    await call('patch', `/admin/admins/${helper.admin.id}`, tokens['super-admin']).send({ permissions: ['admins.manage'] }).expect(200);
    const relog = await call('post', '/admin/auth/login').send({ email: helper.admin.email, password: PASSWORD }).expect(200);
    const res = await call('patch', `/admin/admins/${admins['super-admin'].id}`, relog.body.data.accessToken).send({ role: 'moderator' }).expect(409);
    expect(res.body.error.message).toMatch(/at least one active super admin/);
  });

  it('lists audit entries with filters', async () => {
    const res = await call('get', '/admin/audit-logs?entity=Job&action=job.approve', tokens['super-admin']).expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((l) => l.action === 'job.approve')).toBe(true);
    expect(res.body.data[0].actor).toMatchObject({ name: admins.moderator.name });
    expect(res.body.meta.actions).toEqual(expect.arrayContaining(['job.approve', 'user.block', 'settings.update', 'admin.create']));
    const mine = await call('get', `/admin/audit-logs?actor=${admins.moderator.id}`, tokens['super-admin']).expect(200);
    expect(mine.body.data.every((l) => l.actor.id === admins.moderator.id)).toBe(true);
  });
});
