/**
 * Socket.IO Real-Time Telemetry & Crisis Hub (Slide 9 Branches A/B/C).
 * Authenticates connections via JWT and assigns sockets to `admin-room` or `user:<id>`.
 */
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/auth');

function initSocketHub(io) {
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      return next(new Error('Unauthorized socket connection'));
    }
    try {
      const payload = jwt.verify(token, getJwtSecret());
      socket.userId = payload.sub;
      socket.userRole = payload.role;
      next();
    } catch {
      next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    if (socket.userRole === 'admin') {
      socket.join('admin-room');
    }

    socket.on('sos:ping', (payload) => {
      if (socket.userRole === 'admin') {
        io.to('admin-room').emit('sos:pong', { timestamp: new Date().toISOString(), ...payload });
      }
    });
  });

  return io;
}

module.exports = { initSocketHub };
