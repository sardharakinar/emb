const env = require('../config/env');
const logger = require('../config/logger');
const { connectDb, disconnectDb } = require('../config/db');
const models = require('../models');
const { runDemoSeed } = require('../seeds/demo');

(async () => {
  if (env.isProduction) {
    console.error('Demo data is for development only. Refusing to run with NODE_ENV=production.');
    process.exitCode = 1;
    return;
  }
  try {
    await connectDb(undefined, { retries: 1 });
    await Promise.all(Object.values(models).map((m) => m.createIndexes()));
    logger.info(await runDemoSeed(), 'Demo data ready');
  } catch (err) {
    logger.error({ err }, 'Demo seed failed');
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
})();
