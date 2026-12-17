const express = require('express');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');
const QRCode = require('qrcode');
const { z } = require('zod');
const {
  User,
  AdminConfig,
  SOSAlert,
  IncidentReport,
  ReportUpdate,
  Notification,
  SafetyTip,
  NearbySafePlace,
  ExternalService,
  AppFeedback,
} = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth, requireAdmin);

const sosStatusSchema = z.object({
  status: z.enum(['active', 'acknowledged', 'resolved', 'cancelled']),
  notes: z.string().max(500).optional(),
});

const incidentReviewSchema = z.object({
  status: z.enum(['pending', 'verified', 'resolved', 'rejected']),
  updateNote: z.string().min(3).max(1000),
});

const userStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

const safetyTipSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5),
  category: z.string().min(2).max(80),
});

const safePlaceSchema = z.object({
  name: z.string().min(2).max(140),
  category: z.enum(['police_station', 'hospital', 'shelter', 'campus_security']),
  address: z.string().min(3).max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  contactNo: z.string().max(30).optional().default(''),
});

const externalServiceSchema = z.object({
  name: z.string().min(2).max(120),
  contactNo: z.string().min(2).max(30),
  category: z.string().min(2).max(60).optional().default('emergency'),
  description: z.string().max(400).optional().default(''),
  region: z.string().max(100).optional().default('Karachi / Pakistan'),
});

router.get(
  '/analytics',
  asyncHandler(async (_req, res) => {
    const [
      totalUsers,
      activeSOS,
      totalSOS,
      pendingIncidents,
      verifiedIncidents,
      totalIncidents,
      feedbackAgg,
      incidentsByType,
      sosByStatus,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      SOSAlert.countDocuments({ status: { $in: ['active', 'acknowledged'] } }),
      SOSAlert.countDocuments(),
      IncidentReport.countDocuments({ status: 'pending' }),
      IncidentReport.countDocuments({ status: 'verified' }),
      IncidentReport.countDocuments(),
      AppFeedback.aggregate([
        { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
      IncidentReport.aggregate([{ $group: { _id: '$incidentType', count: { $sum: 1 } } }]),
      SOSAlert.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    res.json({
      analytics: {
        totalUsers,
        activeSOS,
        totalSOS,
        pendingIncidents,
        verifiedIncidents,
        totalIncidents,
        averageRating: feedbackAgg[0]?.avgRating ? Number(feedbackAgg[0].avgRating.toFixed(2)) : 0,
        feedbackCount: feedbackAgg[0]?.count || 0,
        incidentsByType,
        sosByStatus,
      },
    });
  })
);

router.get(
  '/security',
  asyncHandler(async (_req, res) => {
    const cfg = await AdminConfig.findOne({ key: 'primary' });
    res.json({
      totpEnabled: Boolean(cfg?.totpEnabled),
      updatedAt: cfg?.updatedAt || null,
    });
  })
);

router.put(
  '/security/passcode',
  validateBody(
    z.object({
      currentPasscode: z.string().min(1),
      newPasscode: z.string().min(8, 'New passcode must be at least 8 characters').max(100),
    })
  ),
  asyncHandler(async (req, res) => {
    const cfg = await AdminConfig.findOne({ key: 'primary' }).select('+passcodeHash');
    if (!cfg) return res.status(404).json({ error: 'Admin security config not initialized.' });
    const valid = await bcrypt.compare(req.validatedBody.currentPasscode, cfg.passcodeHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current Command Passcode is incorrect.' });
    }
    cfg.passcodeHash = await bcrypt.hash(req.validatedBody.newPasscode, 10);
    await cfg.save();
    res.json({ message: 'Command Passcode updated successfully.' });
  })
);

router.post(
  '/security/2fa/setup',
  asyncHandler(async (_req, res) => {
    const cfg = await AdminConfig.findOne({ key: 'primary' }).select('+totpSecret');
    if (!cfg) return res.status(404).json({ error: 'Admin config not found.' });
    const secret = authenticator.generateSecret();
    cfg.totpSecret = secret;
    await cfg.save();
    const otpauthUrl = authenticator.keyuri('SafeGuard Command', 'SafeGuard', secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);
    res.json({ secret, qrDataUrl });
  })
);

router.post(
  '/security/2fa/verify',
  validateBody(z.object({ code: z.string().min(6).max(8) })),
  asyncHandler(async (req, res) => {
    const cfg = await AdminConfig.findOne({ key: 'primary' }).select('+totpSecret');
    if (!cfg || !cfg.totpSecret) {
      return res.status(400).json({ error: 'Generate a 2FA secret first.' });
    }
    const valid = authenticator.verify({
      token: req.validatedBody.code.trim(),
      secret: cfg.totpSecret,
    });
    if (!valid) {
      return res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
    }
    cfg.totpEnabled = true;
    await cfg.save();
    res.json({ message: 'TOTP 2FA enabled.', totpEnabled: true });
  })
);

router.post(
  '/security/2fa/disable',
  validateBody(z.object({ passcode: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const cfg = await AdminConfig.findOne({ key: 'primary' }).select('+passcodeHash');
    if (!cfg) return res.status(404).json({ error: 'Admin config not found.' });
    const valid = await bcrypt.compare(req.validatedBody.passcode, cfg.passcodeHash);
    if (!valid) {
      return res.status(403).json({ error: 'Incorrect Command Passcode.' });
    }
    cfg.totpEnabled = false;
    cfg.totpSecret = '';
    await cfg.save();
    res.json({ message: 'TOTP 2FA disabled.', totpEnabled: false });
  })
);

router.get(
  '/sos-alerts',
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    const alerts = await SOSAlert.find(filter)
      .populate('userId', 'fullName email phone')
      .sort({ alertTime: -1 })
      .limit(100);
    res.json({ alerts });
  })
);

router.patch(
  '/sos-alerts/:id/status',
  validateBody(sosStatusSchema),
  asyncHandler(async (req, res) => {
    const { status, notes } = req.validatedBody;
    const update = { status };
    if (notes !== undefined) update.notes = notes;
    if (status === 'resolved' || status === 'cancelled') {
      update.resolvedAt = new Date();
      update.resolvedBy = req.user._id;
    }

    const alert = await SOSAlert.findByIdAndUpdate(req.params.id, update, { new: true }).populate(
      'userId',
      'fullName email phone'
    );
    if (!alert) {
      return res.status(404).json({ error: 'SOS alert not found.' });
    }

    await Notification.create({
      userId: alert.userId._id,
      title: `SOS Alert ${status.toUpperCase()}`,
      message: notes || `Safety Command updated your SOS status to ${status}.`,
      type: 'sos',
      metadata: { sosId: alert._id },
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('sos:status', { sosId: alert._id, status, alert });
      io.to(`user:${alert.userId._id}`).emit('sos:status', { sosId: alert._id, status });
    }

    res.json({ alert });
  })
);

router.get(
  '/incidents',
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    const reports = await IncidentReport.find(filter)
      .populate('userId', 'fullName email phone')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ reports });
  })
);

router.patch(
  '/incidents/:id/review',
  validateBody(incidentReviewSchema),
  asyncHandler(async (req, res) => {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Incident report not found.' });
    }

    const previousStatus = report.status;
    report.status = req.validatedBody.status;
    await report.save();

    const updateRecord = await ReportUpdate.create({
      reportId: report._id,
      updatedBy: req.user._id,
      previousStatus,
      newStatus: report.status,
      updateNote: req.validatedBody.updateNote,
    });

    await Notification.create({
      userId: report.userId,
      title: `Incident Report ${report.status.toUpperCase()}`,
      message: `Moderator note on "${report.title}": ${req.validatedBody.updateNote}`,
      type: 'incident',
      metadata: { reportId: report._id },
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('incident:updated', { report, updateRecord });
    }

    res.json({ report, updateRecord });
  })
);

router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find({ role: 'user' }).sort({ createdAt: -1 }).limit(200);
    res.json({ users });
  })
);

router.patch(
  '/users/:id/status',
  validateBody(userStatusSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'user' },
      { status: req.validatedBody.status },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ user });
  })
);

router.post(
  '/safety-tips',
  validateBody(safetyTipSchema),
  asyncHandler(async (req, res) => {
    const tip = await SafetyTip.create({ ...req.validatedBody, createdBy: req.user._id });
    res.status(201).json({ tip });
  })
);

router.delete(
  '/safety-tips/:id',
  asyncHandler(async (req, res) => {
    const deleted = await SafetyTip.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Safety tip not found.' });
    res.json({ message: 'Safety tip deleted.' });
  })
);

router.post(
  '/safe-places',
  validateBody(safePlaceSchema),
  asyncHandler(async (req, res) => {
    const { name, category, address, latitude, longitude, contactNo } = req.validatedBody;
    const place = await NearbySafePlace.create({
      name,
      category,
      address,
      contactNo,
      coordinates: { type: 'Point', coordinates: [longitude, latitude] },
    });
    res.status(201).json({ place });
  })
);

router.delete(
  '/safe-places/:id',
  asyncHandler(async (req, res) => {
    const deleted = await NearbySafePlace.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Safe place not found.' });
    res.json({ message: 'Safe place deleted.' });
  })
);

router.post(
  '/external-services',
  validateBody(externalServiceSchema),
  asyncHandler(async (req, res) => {
    const service = await ExternalService.create(req.validatedBody);
    res.status(201).json({ service });
  })
);

router.delete(
  '/external-services/:id',
  asyncHandler(async (req, res) => {
    const deleted = await ExternalService.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Service not found.' });
    res.json({ message: 'Service deleted.' });
  })
);

module.exports = router;
