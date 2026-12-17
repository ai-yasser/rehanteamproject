const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { authenticator } = require('otplib');
const { Server } = require('socket.io');
const { io: ioClient } = require('socket.io-client');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('../src/app');
const { initSocketHub } = require('../src/sockets/sosSocket');
const models = require('../src/models');
const { encryptPayload, decryptPayload } = require('../src/utils/crypto');
const { runSeed } = require('../../database/seeds/seedData');

let mongoServer;
let app;
let httpServer;
let baseUrl;
let userToken;
let adminToken;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-key-safeguard';
  process.env.ENCRYPTION_KEY = 'test-aes-256-gcm-secret-safeguard';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Ensure geospatial indexes exist before running $near tests
  await Promise.all([
    models.Location.createIndexes(),
    models.IncidentReport.createIndexes(),
    models.NearbySafePlace.createIndexes(),
  ]);

  await runSeed({ models, bcrypt, encryptPayload });

  app = createApp();
  httpServer = http.createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*' } });
  initSocketHub(io);
  app.set('io', io);

  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const userLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'ayesha@safeguard.pk', password: 'SafeUser@2026' });
  userToken = userLogin.body.token;

  const adminLogin = await request(app)
    .post('/api/auth/admin-login')
    .send({ passcode: 'Admin@SafeGuard2026' });
  adminToken = adminLogin.body.token;
}, 60000);

afterAll(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Security & Health', () => {
  it('GET /api/health returns connected database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('encrypts and decrypts location payloads with AES-256-GCM', () => {
    const original = { latitude: 24.8607, longitude: 67.0011, address: 'Karachi' };
    const token = encryptPayload(original);
    expect(token.split(':').length).toBe(3);
    expect(decryptPayload(token)).toEqual(original);
  });

  it('blocks regular users from accessing admin routes (RBAC)', async () => {
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });
});

describe('Auth & Emergency Contacts', () => {
  it('registers a new user with role=user and updates profile', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Sana Tariq',
      email: 'sana.test@safeguard.pk',
      phone: '+923009998877',
      password: 'Password123',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.token).toBeTruthy();

    const contactRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${res.body.token}`)
      .send({
        name: 'Tariq Mahmood',
        relationship: 'Father',
        phone: '+923001234567',
        isPrimary: true,
      });
    expect(contactRes.status).toBe(201);
    expect(contactRes.body.contact.isPrimary).toBe(true);
  });
});

describe('SOS Emergency Pipeline & Real-Time Socket.IO', () => {
  it('triggers SOS, streams GPS location, notifies admin over Socket.IO, and resolves', async () => {
    const adminSocket = ioClient(baseUrl, {
      auth: { token: adminToken },
      transports: ['websocket'],
    });

    const sosReceived = new Promise((resolve) => {
      adminSocket.on('sos:new', (payload) => resolve(payload));
    });

    await new Promise((resolve) => adminSocket.on('connect', resolve));

    const triggerRes = await request(app)
      .post('/api/sos/trigger')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        latitude: 24.8925,
        longitude: 67.0746,
        address: 'Stadium Road, Karachi',
        triggerSource: 'button',
      });

    expect(triggerRes.status).toBe(201);
    const sosId = triggerRes.body.alert._id;

    const socketPayload = await sosReceived;
    expect(socketPayload.alert._id).toBe(sosId);

    const streamRes = await request(app)
      .post(`/api/sos/${sosId}/location`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ latitude: 24.8931, longitude: 67.0752, address: 'Moving North' });
    expect(streamRes.status).toBe(200);
    expect(streamRes.body.streamLength).toBe(2);

    const resolveRes = await request(app)
      .patch(`/api/admin/sos-alerts/${sosId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', notes: 'Rescue team confirmed safety.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.alert.status).toBe('resolved');

    adminSocket.disconnect();
  });
});

describe('Geospatial Safe Places & Incident Moderation', () => {
  it('returns nearby safe places sorted by $near proximity', async () => {
    const res = await request(app)
      .get('/api/locations/nearby-safe-places?lat=24.8925&lng=67.0746&radius=15000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.places.length).toBeGreaterThan(0);
  });

  it('logs an incident report and records Admin ReportUpdate audit note', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        incidentType: 'poor_lighting',
        title: 'Dark Bus Shelter Near NIPA',
        description: 'Street lighting is completely off at night.',
        locationAddress: 'NIPA Chowrangi, Karachi',
        latitude: 24.9178,
        longitude: 67.0971,
      });
    expect(createRes.status).toBe(201);
    const reportId = createRes.body.report._id;

    const reviewRes = await request(app)
      .patch(`/api/admin/incidents/${reportId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', updateNote: 'Verified by moderator; alert published.' });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.report.status).toBe('verified');
    expect(reviewRes.body.updateRecord.updateNote).toContain('Verified');

    const detailRes = await request(app)
      .get(`/api/incidents/${reportId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.updates.length).toBe(1);
  });
});

describe('Community Forum, Safety Tips & Feedback', () => {
  it('creates a post, toggles like, adds comment, and submits feedback', async () => {
    const cats = await request(app)
      .get('/api/community/categories')
      .set('Authorization', `Bearer ${userToken}`);
    expect(cats.status).toBe(200);
    const categoryId = cats.body.categories[0]._id;

    const postRes = await request(app)
      .post('/api/community/posts')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        categoryId,
        title: 'Evening Route Tip',
        content: 'Stick to well-lit main avenues near Gulshan.',
      });
    expect(postRes.status).toBe(201);
    const postId = postRes.body.post._id;

    const likeRes = await request(app)
      .post(`/api/community/posts/${postId}/like`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.liked).toBe(true);
    expect(likeRes.body.likesCount).toBe(1);

    const commentRes = await request(app)
      .post(`/api/community/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ comment: 'Thanks for sharing!' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.commentsCount).toBe(1);

    const fbRes = await request(app)
      .post('/api/community/feedback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ rating: 5, comment: 'Very responsive SOS UI.' });
    expect(fbRes.status).toBe(201);
  });
});

describe('Production Auth, Token Rotation, Safety/Duress PIN & Admin 2FA', () => {
  it('rotates refresh tokens and revokes family on replay reuse', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@safeguard.pk', password: 'SafeUser@2026' });
    expect(loginRes.status).toBe(200);
    const firstRefresh = loginRes.body.refreshToken;
    expect(firstRefresh).toBeTruthy();

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.refreshToken).not.toBe(firstRefresh);

    // Replaying the old rotated refresh token must fail with 401 and invalidate family
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(replayRes.status).toBe(401);

    // Subsequent refresh using the second token must also fail because family was revoked
    const afterRevokeRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken });
    expect(afterRevokeRes.status).toBe(401);
  });

  it('supports OTP forgot-password and reset-password flow', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'sana.test@safeguard.pk' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.devOtpPreview).toHaveLength(6);

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: 'sana.test@safeguard.pk',
        otp: forgotRes.body.devOtpPreview,
        newPassword: 'NewStrongPassword99',
      });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sana.test@safeguard.pk', password: 'NewStrongPassword99' });
    expect(loginNew.status).toBe(200);
  });

  it('enforces 4-digit Safety PIN and Silent Duress PIN on active SOS cancel', async () => {
    const pinSetup = await request(app)
      .put('/api/auth/safety-pin')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ safetyPin: '2468', duressPin: '9110' });
    expect(pinSetup.status).toBe(200);

    const sosRes = await request(app)
      .post('/api/sos/trigger')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ latitude: 24.89, longitude: 67.07, address: 'PIN Test' });
    const sosId = sosRes.body.alert._id;

    // Missing or wrong PIN blocked
    const wrongCancel = await request(app)
      .patch(`/api/sos/${sosId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ pin: '0000' });
    expect(wrongCancel.status).toBe(403);

    // Silent Duress PIN appears cancelled to attacker while keeping SOS active on server!
    const duressCancel = await request(app)
      .patch(`/api/sos/${sosId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ pin: '9110' });
    expect(duressCancel.status).toBe(200);
    expect(duressCancel.body.duressSilent).toBe(true);

    const dbAlert = await models.SOSAlert.findById(sosId);
    expect(dbAlert.status).toBe('active');
    expect(dbAlert.notes).toContain('DURESS');

    // Correct Safety PIN cancels cleanly
    const realCancel = await request(app)
      .patch(`/api/sos/${sosId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ pin: '2468' });
    expect(realCancel.status).toBe(200);
    expect(realCancel.body.alert.status).toBe('cancelled');
  });

  it('supports single-passcode Admin 2FA TOTP setup, login verification, and disable', async () => {
    const setupRes = await request(app)
      .post('/api/admin/security/2fa/setup')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(setupRes.status).toBe(200);
    expect(setupRes.body.secret).toBeTruthy();

    const code = authenticator.generate(setupRes.body.secret);
    const verifyRes = await request(app)
      .post('/api/admin/security/2fa/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.totpEnabled).toBe(true);

    // Step 1: passcode alone asks for 2FA
    const step1 = await request(app)
      .post('/api/auth/admin-login')
      .send({ passcode: 'Admin@SafeGuard2026' });
    expect(step1.status).toBe(200);
    expect(step1.body.requires2FA).toBe(true);

    // Step 2: passcode + valid TOTP issues admin token
    const step2 = await request(app)
      .post('/api/auth/admin-login')
      .send({
        passcode: 'Admin@SafeGuard2026',
        totpCode: authenticator.generate(setupRes.body.secret),
      });
    expect(step2.status).toBe(200);
    expect(step2.body.token).toBeTruthy();

    const disableRes = await request(app)
      .post('/api/admin/security/2fa/disable')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ passcode: 'Admin@SafeGuard2026' });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.totpEnabled).toBe(false);
  });
});
