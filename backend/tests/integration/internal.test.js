const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { runSeed } = require('../../src/seeds/run');
const { Job, JobCategory, Location, EmployerProfile, User } = require('../../src/models');

const SECRET = process.env.CRON_SECRET;
const DAY = 24 * 60 * 60 * 1000;

let app;

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
});

afterAll(stopDb);

const run = (auth) => {
  const req = request(app).post('/api/v1/internal/tasks');
  return auth ? req.set('Authorization', auth) : req;
};

describe('POST /internal/tasks', () => {
  it('rejects calls without the cron secret', async () => {
    expect((await run()).status).toBe(401);
    expect((await run('Bearer wrong-secret')).status).toBe(401);
    expect((await run(`Basic ${SECRET}`)).status).toBe(401);
  });

  it('runs the scheduled tasks and expires old jobs', async () => {
    const surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
    const category = await JobCategory.findOne().lean();
    const user = await User.create({ mobile: '+919000099999', role: 'employer' });
    const employer = await EmployerProfile.create({ user: user._id, companyName: 'Old Works', city: surat._id });
    const job = await Job.create({
      employer: employer._id,
      category: category._id,
      companyName: 'Old Works',
      city: surat._id,
      title: 'Hand Embroidery Karigar',
      salary: { min: 12000, paymentType: 'monthly' },
      jobType: 'full-time',
      description: 'Zardosi and aari hand work on bridal lehengas.',
      contactNumber: '+919000099999',
      status: 'approved',
      approvedAt: new Date(Date.now() - 40 * DAY),
      expiresAt: new Date(Date.now() - DAY),
    });

    const res = await run(`Bearer ${SECRET}`).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({ expired: 1 });
    expect((await Job.findById(job._id).lean()).status).toBe('expired');

    const again = await run(`Bearer ${SECRET}`).expect(200);
    expect(again.body.data.expired).toBe(0);
  });

  it('runs one batch at a time even when called twice at once', async () => {
    const [a, b] = await Promise.all([run(`Bearer ${SECRET}`), run(`Bearer ${SECRET}`)]);
    expect(a.status).toBe(200);
    expect(b.body.data).toEqual(a.body.data);
  });
});

describe('without CRON_SECRET', () => {
  it('hides the route', async () => {
    let isolatedApp;
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    jest.isolateModules(() => {
      isolatedApp = require('../../src/app')();
    });
    process.env.CRON_SECRET = saved;
    const res = await request(isolatedApp).post('/api/v1/internal/tasks').set('Authorization', `Bearer ${saved}`);
    expect(res.status).toBe(404);
  });
});
