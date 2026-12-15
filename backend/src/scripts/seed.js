const logger = require('../config/logger');
const { connectDb, disconnectDb } = require('../config/db');
const models = require('../models');
const { runSeed } = require('../seeds/run');

(async () => {
  try {
    await connectDb(undefined, { retries: 1 });
    const started = Date.now();
    await Promise.all(Object.values(models).map((m) => m.createIndexes()));
    logger.info({ ms: Date.now() - started }, 'Indexes ready');
    const result = await runSeed();
    logger.info(result, 'Seed finished');
  } catch (err) {
    logger.error({ err }, 'Seed failed');
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
})();
