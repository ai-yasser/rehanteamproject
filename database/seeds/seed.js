/**
 * CLI Seed Runner.
 * Invoke from backend/: `npm run seed`
 */
const path = require('path');
const mongoose = require(require.resolve('mongoose', { paths: [path.resolve(__dirname, '../../backend')] }));
const bcrypt = require(require.resolve('bcryptjs', { paths: [path.resolve(__dirname, '../../backend')] }));
require(require.resolve('dotenv', { paths: [path.resolve(__dirname, '../../backend')] })).config({
  path: path.resolve(__dirname, '../../backend/.env'),
});

const { initModels } = require('../models');
const { runSeed } = require('./seedData');
const { encryptPayload } = require('../../backend/src/utils/crypto');

async function main() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('Missing MONGO_URI in backend/.env. See database/README.md for MongoDB Atlas M0 setup.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  const models = initModels(mongoose);
  const result = await runSeed({ models, bcrypt, encryptPayload });
  console.log('Seed completed successfully:', result);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
