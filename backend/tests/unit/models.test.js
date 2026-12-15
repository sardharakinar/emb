const { startDb, clearDb, stopDb } = require('../helpers/db');
const { makeLocations, makeEmployer, makeCategory, jobInput } = require('../helpers/factories');
const { User, Job, Location, JobApplication, WorkerProfile, OtpVerification } = require('../../src/models');

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

describe('User', () => {
  it('rejects a mobile number that is not E.164', async () => {
    await expect(User.create({ mobile: '9876543210', role: 'worker' })).rejects.toThrow(/E\.164/);
  });

  it('allows only one active account per mobile, but re-registration after soft delete', async () => {
    const first = await User.create({ mobile: '+919876543210', role: 'worker' });
    await expect(User.create({ mobile: '+919876543210', role: 'employer' })).rejects.toMatchObject({ code: 11000 });
    await first.softDelete();
    await expect(User.create({ mobile: '+919876543210', role: 'employer' })).resolves.toBeTruthy();
  });

  it('hides soft-deleted users from normal queries', async () => {
    const u = await User.create({ mobile: '+919876500001', role: 'worker' });
    await u.softDelete();
    expect(await User.countDocuments()).toBe(0);
    expect(await User.countDocuments().setOptions({ withDeleted: true })).toBe(1);
  });
});

describe('Location', () => {
  it('fills ancestors from the parent chain', async () => {
    const { country, state, city, area } = await makeLocations();
    expect(area.ancestors.map(String)).toEqual([country.id, state.id, city.id]);
  });

  it('rejects an area whose parent is not a city', async () => {
    const { state } = await makeLocations();
    await expect(Location.create({ type: 'area', slug: 'x', name: { en: 'X' }, parent: state._id })).rejects.toThrow(/parent must be a city/);
  });
});

describe('Job', () => {
  let ctx;
  beforeEach(async () => {
    const locs = await makeLocations();
    const { profile } = await makeEmployer(locs.city);
    ctx = { employer: profile, category: await makeCategory(), city: locs.city, area: locs.area };
  });

  it('generates a slug and fingerprint and starts as draft', async () => {
    const job = await Job.create(jobInput(ctx));
    expect(job.slug).toMatch(/^computer-embroidery-operator-[a-f0-9]{6}$/);
    expect(job.fingerprint).toHaveLength(64);
    expect(job.status).toBe('draft');
  });

  it('gives the same fingerprint to a near-identical repost', async () => {
    const a = await Job.create(jobInput(ctx));
    const b = await Job.create(jobInput(ctx, { title: 'computer embroidery operator!' }));
    expect(a.fingerprint).toBe(b.fingerprint);
  });

  it('rejects salary max below min', async () => {
    await expect(Job.create(jobInput(ctx, { salary: { min: 20000, max: 10000, paymentType: 'monthly' } }))).rejects.toThrow(/salary max/);
  });

  it('rejects an unknown job type', async () => {
    await expect(Job.create(jobInput(ctx, { jobType: 'gig' }))).rejects.toThrow(/jobType/);
  });
});

describe('JobApplication', () => {
  it('allows a worker to apply to a job only once', async () => {
    const locs = await makeLocations();
    const { profile: employer } = await makeEmployer(locs.city);
    const job = await Job.create(jobInput({ employer, category: await makeCategory(), city: locs.city, area: locs.area }));
    const wUser = await User.create({ mobile: '+919876500099', role: 'worker' });
    const worker = await WorkerProfile.create({ user: wUser._id, fullName: 'Suresh Prajapati', city: locs.city._id });
    const input = { job: job._id, worker: worker._id, employer: employer._id };
    const app = await JobApplication.create(input);
    expect(app.statusHistory[0].status).toBe('applied');
    await expect(JobApplication.create(input)).rejects.toMatchObject({ code: 11000 });
  });
});

describe('OtpVerification', () => {
  it('has a TTL index on expiresAt and hides the hash by default', async () => {
    const indexes = await OtpVerification.collection.indexes();
    expect(indexes.find((i) => i.key.expiresAt === 1).expireAfterSeconds).toBe(3600);
    await OtpVerification.create({ mobile: '+919876543210', otpHash: 'hash', purpose: 'login', expiresAt: new Date(Date.now() + 300000) });
    const found = await OtpVerification.findOne({ mobile: '+919876543210' }).lean();
    expect(found.otpHash).toBeUndefined();
  });
});
