import { writeFileSync } from 'node:fs';

const url = (process.env.ADMIN_API_URL || '').trim().replace(/\/+$/, '');
const webUrl = (process.env.ADMIN_WEB_URL || '').trim().replace(/\/+$/, '');

if (!url) {
  if (process.env.VERCEL || process.env.CI) {
    console.error('ADMIN_API_URL is not set. Example: https://api.example.com/api/v1');
    process.exit(1);
  }
  console.log('ADMIN_API_URL is not set, keeping src/environments/environment.ts as it is');
  process.exit(0);
}

if (!/^https?:\/\/[^\s]+\/api\/v1$/.test(url)) {
  console.error(`ADMIN_API_URL must end with /api/v1, got "${url}"`);
  process.exit(1);
}

writeFileSync(
  new URL('../src/environments/environment.ts', import.meta.url),
  `export const environment = {\n  production: true,\n  apiUrl: '${url}',\n  webUrl: '${webUrl || url.replace(/\/api\/v1$/, '')}',\n};\n`,
);
console.log(`Admin API URL set to ${url}`);
