// Helper: connects the tests to a SEPARATE test database called "GearX_POS_test".
// It uses the same MongoDB Atlas cluster as the app (MONGO_URI from .env),
// but the real "GearX_POS" database is never touched.
require('dotenv').config();
const mongoose = require('mongoose');

const TEST_DB = 'GearX_POS_test';

async function connect() {
  const uri = process.env.TEST_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri, { dbName: TEST_DB });

  // Safety check: never run the tests on the real database
  if (mongoose.connection.name !== TEST_DB) {
    throw new Error(`Tests stopped: connected to "${mongoose.connection.name}" instead of "${TEST_DB}"`);
  }
}

async function clear() {
  const collections = mongoose.connection.collections;
  for (const name of Object.keys(collections)) {
    await collections[name].deleteMany({});
  }
}

async function close() {
  if (mongoose.connection.name === TEST_DB) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.connection.close();
}

module.exports = { connect, clear, close };