import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '..', 'backend');
const dbPath = path.join(here, '.mongo-data');
const require = createRequire(path.join(backend, 'package.json'));
const { MongoMemoryServer } = require('mongodb-memory-server');

export const ADMINS = {
  owner: { email: 'owner@example.com', password: 'Owner2026pass', name: 'Owner Admin', role: 'super-admin' },
  support: { email: 'support@example.com', password: 'Support2026pass', name: 'Sonal Support', role: 'support' },
};

const PORT = process.env.E2E_API_PORT || '4000';

function run(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: backend, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${args.join(' ')} failed:\n${out}`))));
  });
}

rmSync(dbPath, { recursive: true, force: true });
mkdirSync(dbPath, { recursive: true });
const mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' }, instance: { dbPath } });
const env = {
  ...process.env,
  NODE_ENV: 'development',
  PORT,
  MONGODB_URI: mongo.getUri(),
  LOG_LEVEL: 'warn',
  JWT_SECRET: 'e2e-jwt-secret-abcdefghijklmnopqrstuvwxyz012345',
  OTP_SECRET: 'e2e-otp-secret-abcdefghijklmnopqrstuvwxyz012345',
  INTERNAL_API_KEY: 'e2e-internal-key-abcdefghijklmnopqrstuvwxyz0123',
  CRON_SECRET: 'e2e-cron-secret-abcdefghijklmnopqrstuvwxyz01234',
  CORS_ORIGINS: 'http://localhost:3000,http://localhost:4200,http://localhost:4300',
  SMS_PROVIDER: 'console',
  WHATSAPP_PROVIDER: 'console',
  STORAGE_DRIVER: 'local',
  RATE_LIMIT_MAX: '5000',
  OTP_MAX_PER_IP_HOUR: '500',
  OTP_RESEND_SEC: '10',
  PUBLIC_API_URL: `http://localhost:${PORT}`,
  PUBLIC_WEB_URL: 'http://localhost:3000',
};

await run(['src/scripts/seed.js'], env);
await run(['src/scripts/seed-demo.js'], env);
for (const admin of Object.values(ADMINS)) {
  await run(['src/scripts/create-admin.js', '--email', admin.email, '--name', admin.name, '--role', admin.role], { ...env, ADMIN_PASSWORD: admin.password });
}

const api = spawn(process.execPath, ['src/server.js'], { cwd: backend, env, stdio: ['ignore', 'inherit', 'inherit'] });
console.log(`E2E stack: API on http://localhost:${PORT}, MongoDB at ${mongo.getUri()}`);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  api.kill();
  await mongo.stop({ doCleanup: true, force: true });
  process.exit(0);
}
api.on('exit', (code) => {
  if (!stopping) {
    console.error(`API exited with code ${code}`);
    mongo.stop().finally(() => process.exit(1));
  }
});
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
