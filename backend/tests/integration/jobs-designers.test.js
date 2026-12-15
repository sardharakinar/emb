const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { loginUser } = require('../helpers/auth');
const { runSeed } = require('../../src/seeds/run');
const { runDemoSeed } = require('../../src/seeds/demo');
const { Job, JobCategory, ContactLog, User, DesignerProfile } = require('../../src/models');

let app;

beforeAll(async () => {
  await startDb();
  await runSeed();
  await runDemoSeed();
  app = createApp();
});

afterAll(stopDb);

const get = (url, token) => {
  const req = request(app).get(`/api/v1${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

describe('demo seed', () => {
  it('is repeatable and counts open jobs per category', async () => {
    const again = await runDemoSeed();
    expect(again.removedUsers).toBe(14);
    expect(await Job.countDocuments()).toBe(25);
    const operator = await JobCategory.findOne({ slug: 'embroidery-machine-operator' }).lean();
    expect(operator.jobCount).toBe(5);
  });
});

describe('GET /jobs', () => {
  it('lists only open jobs, newest first, without contact numbers', async () => {
    const res = await get('/jobs?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ total: 23, page: 1, totalPages: 1 });
    const titles = res.body.data.map((j) => j.title);
    expect(titles).not.toContain('Old posting: Machine Operator');
    expect(titles).not.toContain('Waiting for approval: Helper');
    const dates = res.body.data.map((j) => new Date(j.postedAt).getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
    expect(JSON.stringify(res.body)).not.toMatch(/\+917000000/);
    expect(res.body.data[0]).toMatchObject({ city: { slug: 'surat', name: { en: 'Surat', hi: 'सूरत', gu: 'સુરત' } }, isOpen: true });
  });

  it('filters by city, area and category and echoes their names', async () => {
    const res = await get('/jobs?city=surat&area=varachha&category=embroidery-machine-operator,computer-embroidery-operator');
    expect(res.body.data.map((j) => j.title).sort()).toEqual(['Computer Embroidery Operator', 'Machine Operator + Trainer']);
    expect(res.body.meta.filters).toMatchObject({ city: { slug: 'surat' }, area: { slug: 'varachha' } });
    expect(res.body.meta.filters.categories.map((c) => c.slug).sort()).toEqual(['computer-embroidery-operator', 'embroidery-machine-operator']);
  });

  it('returns nothing for an unknown city instead of everything', async () => {
    const res = await get('/jobs?city=atlantis');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.filters.city).toBeNull();
  });

  it('filters by text, job type, experience, salary, verified and featured', async () => {
    expect((await get('/jobs?q=zardosi')).body.data.map((j) => j.title)).toEqual(['Zardosi Karigar for Bridal Orders']);
    expect((await get('/jobs?q=wilcom-e4-2')).body.data.map((j) => j.title)).toEqual(expect.arrayContaining(['Punching Designer (Wilcom)']));
    expect((await get('/jobs?q=a.*')).body.data).toEqual([]);

    const wfh = (await get('/jobs?jobType=work-from-home,freelance')).body.data;
    expect(wfh.map((j) => j.jobType).sort()).toEqual(['freelance', 'work-from-home']);

    const fresher = (await get('/jobs?experience=fresher&limit=50')).body.data;
    expect(fresher.length).toBe(6);
    expect(fresher.every((j) => j.experience.fresherAllowed)).toBe(true);

    const rich = (await get('/jobs?minSalary=30000')).body.data;
    expect(rich.map((j) => j.title).sort()).toEqual(['Embroidery Designer for Bridal Lehenga', 'Production Floor Supervisor', 'Production Manager', 'Punching Designer (Wilcom)']);
    expect((await get('/jobs?minSalary=20000&limit=50')).body.data.every((j) => j.salary.paymentType === 'monthly')).toBe(true);

    const verified = (await get('/jobs?verified=true&limit=50')).body.data;
    expect(verified.every((j) => j.verifiedEmployer)).toBe(true);
    expect(verified.length).toBeLessThan(23);

    const featured = (await get('/jobs?featured=true')).body.data;
    expect(featured).toHaveLength(3);
    expect(featured.every((j) => j.isFeatured)).toBe(true);
  });

  it('sorts by salary and paginates', async () => {
    const top = (await get('/jobs?sort=salary&limit=1')).body;
    expect(top.data[0].title).toBe('Production Manager');
    const p2 = (await get('/jobs?limit=10&page=3')).body;
    expect(p2.data).toHaveLength(3);
    expect(p2.meta).toMatchObject({ page: 3, totalPages: 3, total: 23 });
  });

  it('rejects bad filters', async () => {
    expect((await get('/jobs?jobType=space')).status).toBe(400);
    expect((await get('/jobs?page=999')).status).toBe(400);
    expect((await get('/jobs?unknown=1')).status).toBe(400);
    expect((await get('/jobs?city[$ne]=x')).status).toBe(400);
  });
});

describe('GET /jobs/:slug', () => {
  it('returns details, employer summary and similar jobs, and counts the view', async () => {
    const job = await Job.findOne({ title: 'Computer Embroidery Operator', isFeatured: true }).lean();
    const res = await get(`/jobs/${job.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      slug: job.slug,
      isFeatured: true,
      hasWhatsapp: true,
      skills: expect.arrayContaining(['multi-head-machine']),
      employer: { companyName: 'Shree Laxmi Embroidery', verified: true, machineCount: 6, openJobs: 3 },
    });
    expect(res.body.data.similar.items.length).toBeGreaterThan(0);
    expect(res.body.data.similar.items.map((s) => s.slug)).not.toContain(job.slug);
    expect(JSON.stringify(res.body)).not.toMatch(/\+917000000/);
    await new Promise((r) => setTimeout(r, 100));
    expect((await Job.findById(job._id).lean()).counts.views).toBe(1);
  });

  it('shows an expired job as closed but hides pending ones', async () => {
    const expired = await Job.findOne({ status: 'expired' }).lean();
    const res = await get(`/jobs/${expired.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.data.isOpen).toBe(false);
    const pending = await Job.findOne({ status: 'pending' }).lean();
    expect((await get(`/jobs/${pending.slug}`)).status).toBe(404);
  });
});

describe('GET /jobs/:id/contact', () => {
  it('needs login, returns numbers and logs the contact once per day', async () => {
    const job = await Job.findOne({ status: 'approved' }).lean();
    expect((await get(`/jobs/${job._id}/contact`)).status).toBe(401);

    const worker = await loginUser(app, { role: 'worker' });
    const res = await get(`/jobs/${job._id}/contact?channel=whatsapp`, worker.accessToken);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toEqual({ phone: job.contactNumber, whatsapp: job.whatsappNumber });

    await get(`/jobs/${job._id}/contact?channel=whatsapp`, worker.accessToken).expect(200);
    expect(await ContactLog.countDocuments({ from: worker.user.id, job: job._id })).toBe(1);
    expect((await Job.findById(job._id).lean()).counts.contacts).toBe(1);
  });

  it('refuses closed jobs and enforces a daily limit', async () => {
    const worker = await loginUser(app);
    const expired = await Job.findOne({ status: 'expired' }).lean();
    const closed = await get(`/jobs/${expired._id}/contact`, worker.accessToken);
    expect(closed.status).toBe(410);
    expect(closed.body.error.code).toBe('JOB_CLOSED');

    const someone = await User.findOne({ role: 'employer' }).lean();
    await ContactLog.insertMany(Array.from({ length: 60 }, () => ({ from: worker.user.id, toUser: someone._id, channel: 'call' })));
    const job = await Job.findOne({ status: 'approved' }).lean();
    const limited = await get(`/jobs/${job._id}/contact`, worker.accessToken);
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('CONTACT_LIMIT');
  });
});

describe('designers', () => {
  it('lists featured designers first and filters', async () => {
    const all = (await get('/designers')).body;
    expect(all.meta.total).toBe(6);
    expect(all.data.slice(0, 2).every((d) => d.isFeatured)).toBe(true);
    expect(all.data[0]).toMatchObject({ name: expect.any(String), city: { slug: 'surat' }, software: expect.any(Array) });

    expect((await get('/designers?category=digitizing')).body.data.map((d) => d.name).sort()).toEqual(['Hetal Bhalala', 'Rakesh Patel']);
    expect((await get('/designers?software=emcad')).body.data.map((d) => d.name)).toEqual(['Mehul Vaghasiya']);
    expect((await get('/designers?minExperience=8')).body.data).toHaveLength(2);
    expect((await get('/designers?availability=open-to-freelance')).body.data.map((d) => d.name)).toEqual(['Jignesh Desai']);
    expect((await get('/designers?q=vikas')).body.data.map((d) => d.name)).toEqual(['Vikas Rathod']);
    expect((await get('/designers?q=bridal')).body.data.map((d) => d.name)).toEqual(['Vikas Rathod']);
    expect((await get('/designers?sort=experience&limit=1')).body.data[0].name).toBe('Vikas Rathod');
  });

  it('shows designer details and hides unlisted or blocked designers', async () => {
    const d = await DesignerProfile.findOne({ headline: /Butta/ }).lean();
    const res = await get(`/designers/${d._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Jignesh Desai', about: expect.stringContaining('Jignesh'), portfolio: [] });
    expect(JSON.stringify(res.body)).not.toMatch(/\+917000000/);

    await DesignerProfile.updateOne({ _id: d._id }, { $set: { isListed: false } });
    expect((await get(`/designers/${d._id}`)).status).toBe(404);
    await DesignerProfile.updateOne({ _id: d._id }, { $set: { isListed: true } });

    await User.updateOne({ _id: d.user }, { $set: { status: 'blocked' } });
    expect((await get(`/designers/${d._id}`)).status).toBe(404);
    expect((await get('/designers?q=jignesh')).body.data).toEqual([]);
    await User.updateOne({ _id: d.user }, { $set: { status: 'active' } });
  });

  it('reveals a designer number only to logged-in users', async () => {
    const d = await DesignerProfile.findOne({ headline: /Digitizer/ }).lean();
    expect((await get(`/designers/${d._id}/contact`)).status).toBe(401);
    const employer = await loginUser(app, { role: 'employer' });
    const res = await get(`/designers/${d._id}/contact?channel=call`, employer.accessToken);
    expect(res.status).toBe(200);
    const owner = await User.findById(d.user).lean();
    expect(res.body.data.phone).toBe(owner.mobile);
    expect(await ContactLog.countDocuments({ from: employer.user.id, toUser: d.user })).toBe(1);
  });
});
