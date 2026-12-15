const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, '').split('=');
    return [key, rest.join('=')];
  }),
);

const trim = (url) => (url || '').replace(/\/+$/, '');
const API = trim(args.api || process.env.SMOKE_API_URL);
const WEB = trim(args.web || process.env.SMOKE_WEB_URL);
const ADMIN = trim(args.admin || process.env.SMOKE_ADMIN_URL);

if (!API || !WEB) {
  console.error('Usage: node scripts/smoke.mjs --api=https://api.example.com/api/v1 --web=https://www.example.com [--admin=https://admin.example.com]');
  process.exit(2);
}

const PHONE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/;
const results = [];

async function check(name, fn) {
  try {
    const note = await fn();
    results.push({ ok: true, name, note: note || '' });
  } catch (err) {
    results.push({ ok: false, name, note: err.message });
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(url, init = {}) {
  const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(90_000), ...init });
  const text = await res.text();
  return { res, text, headers: res.headers };
}

await check('API is healthy and connected to MongoDB', async () => {
  const started = Date.now();
  const { res, text } = await get(`${API}/health`);
  const body = JSON.parse(text);
  assert(res.status === 200 && body.data?.db === 'connected', `status ${res.status}, db ${body.data?.db}`);
  return `${Date.now() - started} ms`;
});

await check('API serves master data with caching', async () => {
  const { res, text, headers } = await get(`${API}/categories`);
  assert(res.status === 200, `status ${res.status}`);
  assert(JSON.parse(text).data.length > 0, 'no categories: run npm run seed against production');
  assert(/public/.test(headers.get('cache-control') || ''), `cache-control is "${headers.get('cache-control')}"`);
  return `${JSON.parse(text).data.length} categories`;
});

await check('API sends security headers', async () => {
  const { headers } = await get(`${API}/health`);
  assert(headers.get('x-content-type-options') === 'nosniff', 'nosniff missing');
  assert(!headers.get('x-powered-by'), 'x-powered-by is exposed');
  assert(headers.get('strict-transport-security') || !API.startsWith('https'), 'HSTS missing');
});

await check('public job and sitemap data contain no phone numbers', async () => {
  for (const path of ['/jobs?limit=50', '/designers?limit=50', '/sitemap']) {
    const { res, text } = await get(`${API}${path}`);
    assert(res.status === 200, `${path} returned ${res.status}`);
    assert(!PHONE.test(text) && !/"(contactNumber|whatsappNumber|mobile)"/.test(text), `${path} contains contact details`);
  }
});

await check('API allows the website origin (CORS)', async () => {
  const { res, headers } = await get(`${API}/auth/otp/request`, {
    method: 'OPTIONS',
    headers: { Origin: WEB, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  assert(res.status < 300, `preflight status ${res.status}`);
  assert(headers.get('access-control-allow-origin') === WEB, `allow-origin is "${headers.get('access-control-allow-origin')}": add ${WEB} to CORS_ORIGINS`);
  assert(headers.get('access-control-allow-credentials') === 'true', 'credentials not allowed: refresh cookie will not work');
});

await check('API refuses other origins (CORS)', async () => {
  const { headers } = await get(`${API}/auth/otp/request`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example.net', 'Access-Control-Request-Method': 'POST' },
  });
  assert(!headers.get('access-control-allow-origin'), 'a random origin was allowed');
});

await check('scheduled task endpoint is protected', async () => {
  const { res } = await get(`${API}/internal/tasks`, { method: 'POST' });
  assert([401, 404].includes(res.status), `status ${res.status}`);
  return res.status === 404 ? 'CRON_SECRET not set (in-process scheduler only)' : 'needs CRON_SECRET';
});

await check('website home page renders with the right canonical URL', async () => {
  const started = Date.now();
  const { res, text } = await get(`${WEB}/en`);
  assert(res.status === 200, `status ${res.status}`);
  const canonical = text.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert(canonical === `${WEB}/en`, `canonical is ${canonical}: check NEXT_PUBLIC_SITE_URL`);
  assert(text.includes('"@type":"Organization"'), 'Organization JSON-LD missing');
  return `${Date.now() - started} ms`;
});

await check('website sends security headers', async () => {
  const { headers } = await get(`${WEB}/en`);
  const csp = headers.get('content-security-policy') || '';
  assert(csp.includes("frame-ancestors 'none'"), 'CSP missing');
  assert(WEB.includes('localhost') || !csp.includes('localhost'), 'CSP still points to localhost: set NEXT_PUBLIC_API_URL and redeploy');
  assert(headers.get('x-frame-options') === 'DENY', 'X-Frame-Options missing');
  assert(headers.get('strict-transport-security') || !WEB.startsWith('https'), 'HSTS missing');
});

await check('website redirects / to a language', async () => {
  const { res, headers } = await get(`${WEB}/`);
  assert(res.status >= 300 && res.status < 400 && /\/(en|hi|gu)$/.test(headers.get('location') || ''), `status ${res.status}, location ${headers.get('location')}`);
});

await check('robots.txt points to the sitemap and blocks private pages', async () => {
  const { text } = await get(`${WEB}/robots.txt`);
  assert(text.includes(`Sitemap: ${WEB}/sitemap.xml`), 'Sitemap line missing or wrong domain');
  assert(text.includes('Disallow: /en/account'), 'account pages not blocked');
});

await check('sitemap index lists job pages', async () => {
  const { res, text } = await get(`${WEB}/sitemap.xml`);
  assert(res.status === 200, `status ${res.status}`);
  const jobs = text.match(/<loc>[^<]*jobs-\d+\.xml<\/loc>/g) || [];
  assert(text.includes('<sitemapindex'), 'not a sitemap index');
  return `${jobs.length} job sitemap file(s)`;
});

await check('private pages are noindex', async () => {
  const { headers } = await get(`${WEB}/en/account`);
  assert((headers.get('x-robots-tag') || '').includes('noindex'), 'X-Robots-Tag missing');
});

await check('Open Graph image renders', async () => {
  const { res, headers } = await get(`${WEB}/en/opengraph-image`);
  assert(res.status === 200 && headers.get('content-type') === 'image/png', `status ${res.status}`);
});

if (ADMIN) {
  await check('admin panel loads and is never indexed', async () => {
    const { res, text, headers } = await get(`${ADMIN}/`);
    assert(res.status === 200, `status ${res.status}`);
    assert(text.includes('<app-root'), 'Angular app not found');
    assert((headers.get('x-robots-tag') || '').includes('noindex'), 'X-Robots-Tag missing');
    assert((headers.get('content-security-policy') || '').includes("script-src 'self'"), 'CSP missing');
  });

  await check('admin deep links work (SPA rewrite)', async () => {
    const { res, text } = await get(`${ADMIN}/jobs`);
    assert(res.status === 200 && text.includes('<app-root'), `status ${res.status}`);
  });

  await check('API allows the admin origin (CORS)', async () => {
    const { headers } = await get(`${API}/admin/auth/login`, {
      method: 'OPTIONS',
      headers: { Origin: ADMIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    assert(headers.get('access-control-allow-origin') === ADMIN, `add ${ADMIN} to CORS_ORIGINS`);
  });
}

const width = Math.max(...results.map((r) => r.name.length));
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(width)}  ${r.note}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
