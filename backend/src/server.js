require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocketHub } = require('./sockets/sosSocket');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDB(process.env.MONGO_URI);
  console.log('[SafeGuard] Connected to MongoDB');

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] },
  });

  initSocketHub(io);
  app.set('io', io);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SafeGuard] API & Socket.IO Hub listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[SafeGuard] Fatal startup error:', err);
  process.exit(1);
});
