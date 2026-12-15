const logger = require('../config/logger');
const { connectDb, disconnectDb } = require('../config/db');
const models = require('../models');

(async () => {
  try {
    await connectDb(undefined, { retries: 1 });
    for (const [name, model] of Object.entries(models)) {
      const dropped = await model.syncIndexes();
      logger.info({ model: name, dropped }, 'Indexes in sync');
    }
  } catch (err) {
    logger.error({ err }, 'Index sync failed');
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
})();
