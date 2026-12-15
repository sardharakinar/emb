const request = require('supertest');
const createApp = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { runSeed } = require('../../src/seeds/run');
const { Location } = require('../../src/models');

let app;

beforeAll(async () => {
  await startDb();
  await runSeed();
  app = createApp();
});

afterAll(stopDb);

describe('GET /api/v1/health', () => {
  it('reports ok when the database is connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', db: 'connected' } });
  });
});

describe('GET /api/v1/categories', () => {
  it('returns the 13 seeded categories in order with all three languages', async () => {
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(13);
    expect(res.body.data[0]).toMatchObject({ slug: 'embroidery-designer', name: { en: 'Embroidery Designer', hi: expect.any(String), gu: expect.any(String) } });
    expect(res.body.data[0].id).toMatch(/^[a-f0-9]{24}$/);
    expect(res.headers['cache-control']).toMatch(/max-age=300/);
  });
});

describe('GET /api/v1/locations', () => {
  it('walks country → state → city → area', async () => {
    const countries = await request(app).get('/api/v1/locations?type=country');
    expect(countries.body.data.map((c) => c.slug)).toEqual(['india']);

    const surat = await Location.findOne({ type: 'city', slug: 'surat' });
    const areas = await request(app).get(`/api/v1/locations?type=area&parent=${surat.id}`);
    expect(areas.status).toBe(200);
    expect(areas.body.data[0]).toMatchObject({ slug: 'varachha', name: { gu: 'વરાછા' } });
  });

  it('requires a parent for anything below country', async () => {
    const res = await request(app).get('/api/v1/locations?type=city');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(res.body.error.details[0]).toMatchObject({ field: 'parent' });
  });

  it('rejects a malformed parent id', async () => {
    const res = await request(app).get('/api/v1/locations?type=area&parent=abc');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/master-data', () => {
  it('lists software', async () => {
    const res = await request(app).get('/api/v1/master-data?type=software');
    expect(res.status).toBe(200);
    expect(res.body.data.map((d) => d.slug)).toContain('wilcom-e4-2');
  });
});

describe('GET /api/v1/settings/public', () => {
  it('returns the theme colours', async () => {
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.status).toBe(200);
    expect(res.body.data.theme).toEqual({ primary: '#142D4E', secondary: '#0D9488', accent: '#F59E0B' });
  });
});

describe('security and errors', () => {
  it('rejects bodies with Mongo operator keys', async () => {
    const res = await request(app).post('/api/v1/categories').send({ slug: { $ne: null } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNSAFE_INPUT');
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });

  it('sets secure headers', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('runs the seed twice without duplicates', async () => {
    await runSeed();
    const res = await request(app).get('/api/v1/categories');
    expect(res.body.data).toHaveLength(13);
  });
});
