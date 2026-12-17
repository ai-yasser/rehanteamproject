const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');
const { z } = require('zod');
const {
  User,
  RefreshToken,
  AdminConfig,
  EmergencyContact,
  SOSAlert,
  IncidentReport,
  Notification,
} = require('../models');
const { issueTokenPair, hashToken, signToken, requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { sendOtpEmail } = require('../utils/mailer');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(7).max(25),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceInfo: z.string().max(80).optional(),
});

const adminLoginSchema = z.object({
  passcode: z.string().min(1),
  totpCode: z.string().max(10).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  newPassword: z.string().min(8).max(100),
});

const profileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  phone: z.string().min(7).max(25).optional(),
  profilePicture: z.string().max(500000).optional(),
  expoPushToken: z.string().max(300).optional(),
  biometricEnabled: z.boolean().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

const safetyPinSchema = z.object({
  safetyPin: z.string().regex(/^\d{4}$/, 'Safety PIN must be 4 digits'),
  duressPin: z.string().regex(/^\d{4}$/, 'Duress PIN must be 4 digits').optional().or(z.literal('')),
});

function sanitizeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    profilePicture: user.profilePicture,
    role: user.role,
    status: user.status,
    designation: user.designation,
    biometricEnabled: Boolean(user.biometricEnabled),
    hasSafetyPin: Boolean(user.safetyPinHash),
    createdAt: user.createdAt,
  };
}

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password } = req.validatedBody;
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      fullName,
      email: normalizedEmail,
      phone,
      passwordHash,
      role: 'user',
    });

    await Notification.create({
      userId: user._id,
      title: 'Welcome to SafeGuard',
      message: 'Add your trusted emergency contacts and set a 4-digit Safety PIN in Profile.',
      type: 'system',
    });

    const { token, refreshToken } = await issueTokenPair(user);
    res.status(201).json({ token, refreshToken, user: sanitizeUser(user) });
  })
);

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password, deviceInfo } = req.validatedBody;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+passwordHash +safetyPinHash'
    );
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Account is suspended. Contact administrator.' });
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(423).json({
        error: 'Account temporarily locked due to failed attempts. Try again in 15 minutes.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await user.save();
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    const { token, refreshToken } = await issueTokenPair(user, deviceInfo);
    res.json({ token, refreshToken, user: sanitizeUser(user) });
  })
);

// Single-Passcode Web Admin Login + optional free TOTP 2FA
router.post(
  '/admin-login',
  validateBody(adminLoginSchema),
  asyncHandler(async (req, res) => {
    const { passcode, totpCode } = req.validatedBody;

    let adminCfg = await AdminConfig.findOne({ key: 'primary' }).select('+passcodeHash +totpSecret');
    if (!adminCfg) {
      const initial = process.env.ADMIN_PASSCODE || 'Admin@SafeGuard2026';
      adminCfg = await AdminConfig.create({
        key: 'primary',
        passcodeHash: await bcrypt.hash(initial, 10),
        totpEnabled: false,
      });
      adminCfg = await AdminConfig.findById(adminCfg._id).select('+passcodeHash +totpSecret');
    }

    if (adminCfg.lockUntil && adminCfg.lockUntil > new Date()) {
      return res.status(423).json({
        error: 'Command Console locked due to repeated failed attempts. Try again in 15 minutes.',
      });
    }

    const validPasscode = await bcrypt.compare(passcode, adminCfg.passcodeHash);
    if (!validPasscode) {
      adminCfg.failedAttempts = (adminCfg.failedAttempts || 0) + 1;
      if (adminCfg.failedAttempts >= 5) {
        adminCfg.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await adminCfg.save();
      return res.status(401).json({ error: 'Invalid Command Passcode.' });
    }

    if (adminCfg.totpEnabled) {
      if (!totpCode) {
        return res.status(200).json({ requires2FA: true });
      }
      const validTotp = authenticator.verify({
        token: totpCode.trim(),
        secret: adminCfg.totpSecret,
      });
      if (!validTotp) {
        return res.status(401).json({ error: 'Invalid 2FA authenticator code.' });
      }
    }

    adminCfg.failedAttempts = 0;
    adminCfg.lockUntil = null;
    await adminCfg.save();

    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      adminUser = await User.create({
        fullName: 'SafeGuard Operations Admin',
        email: 'admin@safeguard.pk',
        phone: '+923001112233',
        passwordHash: adminCfg.passcodeHash,
        role: 'admin',
        status: 'active',
        designation: 'Safety Command Moderator',
      });
    }

    const { token, refreshToken } = await issueTokenPair(adminUser, 'admin-web');
    res.json({ token, refreshToken, user: sanitizeUser(adminUser) });
  })
);

router.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const tokenHash = hashToken(req.validatedBody.refreshToken);
    const record = await RefreshToken.findOne({ tokenHash });

    if (!record) {
      return res.status(401).json({ error: 'Invalid refresh token.' });
    }

    // Reuse detection: if an already-revoked token is replayed, invalidate the whole family
    if (record.revokedAt) {
      await RefreshToken.updateMany(
        { familyId: record.familyId, revokedAt: null },
        { revokedAt: new Date() }
      );
      return res.status(401).json({ error: 'Session compromised. Please sign in again.' });
    }

    if (record.expiresAt < new Date()) {
      return res.status(401).json({ error: 'Refresh token expired. Please sign in again.' });
    }

    const user = await User.findById(record.userId).select('+safetyPinHash');
    if (!user || user.status === 'suspended') {
      return res.status(401).json({ error: 'User account unavailable.' });
    }

    record.revokedAt = new Date();
    await record.save();

    const newRawRefresh = crypto.randomBytes(40).toString('hex');
    await RefreshToken.create({
      userId: user._id,
      tokenHash: hashToken(newRawRefresh),
      familyId: record.familyId,
      deviceInfo: record.deviceInfo,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const token = signToken(user);
    res.json({ token, refreshToken: newRawRefresh, user: sanitizeUser(user) });
  })
);

router.post(
  '/forgot-password',
  validateBody(forgotSchema),
  asyncHandler(async (req, res) => {
    const email = req.validatedBody.email.toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user) {
      // Prevent email enumeration
      return res.json({ message: 'If that email exists, a 6-digit verification code has been sent.' });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    user.otpCodeHash = await bcrypt.hash(otp, 8);
    user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const mailResult = await sendOtpEmail({ to: user.email, fullName: user.fullName, otp });
    res.json({
      message: 'Verification code dispatched. Check your email (expires in 10 minutes).',
      emailDelivered: mailResult.delivered,
      ...(mailResult.previewOtp ? { devOtpPreview: mailResult.previewOtp } : {}),
    });
  })
);

router.post(
  '/reset-password',
  validateBody(resetSchema),
  asyncHandler(async (req, res) => {
    const { email, otp, newPassword } = req.validatedBody;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+otpCodeHash +passwordHash'
    );
    if (!user || !user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }

    const match = await bcrypt.compare(otp, user.otpCodeHash);
    if (!match) {
      return res.status(400).json({ error: 'Incorrect verification code.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.otpCodeHash = '';
    user.otpExpiresAt = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
    res.json({ message: 'Password reset successfully. You can now sign in.' });
  })
);

router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawRefresh = req.body?.refreshToken;
    if (rawRefresh) {
      const rec = await RefreshToken.findOne({ tokenHash: hashToken(rawRefresh) });
      if (rec) {
        await RefreshToken.updateMany({ familyId: rec.familyId }, { revokedAt: new Date() });
      }
    }
    await User.findByIdAndUpdate(req.user._id, { expoPushToken: '' });
    res.json({ message: 'Logged out successfully.' });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const full = await User.findById(req.user._id).select('+safetyPinHash');
    res.json({ user: sanitizeUser(full) });
  })
);

router.put(
  '/profile',
  requireAuth,
  validateBody(profileSchema),
  asyncHandler(async (req, res) => {
    const updated = await User.findByIdAndUpdate(req.user._id, req.validatedBody, {
      new: true,
      runValidators: true,
    }).select('+safetyPinHash');
    res.json({ user: sanitizeUser(updated) });
  })
);

router.put(
  '/safety-pin',
  requireAuth,
  validateBody(safetyPinSchema),
  asyncHandler(async (req, res) => {
    const { safetyPin, duressPin } = req.validatedBody;
    if (duressPin && duressPin === safetyPin) {
      return res.status(400).json({ error: 'Silent Duress PIN must differ from your Safety PIN.' });
    }
    const update = {
      safetyPinHash: await bcrypt.hash(safetyPin, 10),
      duressPinHash: duressPin ? await bcrypt.hash(duressPin, 10) : '',
    };
    const updated = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select(
      '+safetyPinHash'
    );
    res.json({ message: 'Safety PIN configured.', user: sanitizeUser(updated) });
  })
);

router.put(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
    res.json({ message: 'Password updated successfully.' });
  })
);

router.delete(
  '/account',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    await Promise.all([
      RefreshToken.deleteMany({ userId }),
      EmergencyContact.deleteMany({ userId }),
      SOSAlert.deleteMany({ userId }),
      IncidentReport.deleteMany({ userId }),
      Notification.deleteMany({ userId }),
      User.findByIdAndDelete(userId),
    ]);
    res.json({ message: 'Account and associated safety records deleted.' });
  })
);

module.exports = router;
