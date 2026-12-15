const { parseArgs } = require('node:util');
const readline = require('node:readline/promises');
const logger = require('../config/logger');
const { connectDb, disconnectDb } = require('../config/db');
const { AdminUser } = require('../models');
const { createAdminInput } = require('../validators/auth.validators');
const { createAdmin } = require('../services/admin-auth.service');

async function askPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question('Password (min 10 chars, letters + numbers): ');
  } finally {
    rl.close();
  }
}

(async () => {
  try {
    const { values } = parseArgs({
      options: {
        email: { type: 'string' },
        name: { type: 'string' },
        role: { type: 'string', default: 'super-admin' },
      },
    });
    const password = await askPassword();
    const parsed = createAdminInput.safeParse({ ...values, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
      console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name" [--role super-admin|moderator|support]');
      process.exitCode = 1;
      return;
    }

    await connectDb(undefined, { retries: 1 });
    await AdminUser.createIndexes();
    if (await AdminUser.exists({ email: parsed.data.email })) {
      console.error(`An admin with email ${parsed.data.email} already exists.`);
      process.exitCode = 1;
      return;
    }
    const admin = await createAdmin(parsed.data);
    logger.info({ id: admin.id, email: admin.email, role: admin.role }, 'Admin created');
  } catch (err) {
    logger.error({ err }, 'Could not create admin');
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
})();
