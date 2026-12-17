/**
 * Zero-config local demo server backed by mongodb-memory-server + Karachi seed data.
 * Useful for instant local testing, emulator verification, and offline demos.
 */
require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('./app');
const { initSocketHub } = require('./sockets/sosSocket');
const models = require('./models');
const { encryptPayload } = require('./utils/crypto');
const { runSeed } = require('../../database/seeds/seedData');

const PORT = Number(process.env.PORT) || 5000;

async function startDemoServer() {
  const mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  await Promise.all([
    models.Location.createIndexes(),
    models.IncidentReport.createIndexes(),
    models.NearbySafePlace.createIndexes(),
  ]);
  await runSeed({ models, bcrypt, encryptPayload });

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] },
  });
  initSocketHub(io);
  app.set('io', io);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SafeGuard Demo Hub] Listening on http://0.0.0.0:${PORT} (In-Memory MongoDB Seeded)`);
  });
}

startDemoServer().catch((err) => {
  console.error('[SafeGuard Demo Hub] Failed:', err);
  process.exit(1);
});
