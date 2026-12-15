const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const models = require('../../src/models');

let replSet;

async function startDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replSet.getUri(), { dbName: 'test' });
  await Promise.all(Object.values(models).map((m) => m.init()));
}

async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

async function stopDb() {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
}

module.exports = { startDb, clearDb, stopDb };
