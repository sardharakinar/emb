const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');

mongoose.set('strictQuery', true);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connectDb(uri = env.MONGODB_URI, { retries = 5, dbName = env.MONGODB_DB_NAME } = {}) {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        dbName,
        autoIndex: !env.isProduction,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      });
      logger.info({ db: dbName }, 'MongoDB connected');
      return mongoose.connection;
    } catch (err) {
      logger.error({ err: err.message, attempt }, 'MongoDB connection failed');
      if (attempt === retries) throw err;
      await sleep(Math.min(1000 * 2 ** attempt, 15000));
    }
  }
  return mongoose.connection;
}

async function disconnectDb() {
  await mongoose.disconnect();
}

const dbState = () => ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';

module.exports = { connectDb, disconnectDb, dbState };
