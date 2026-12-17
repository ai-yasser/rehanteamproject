const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const { IncidentReport, ReportUpdate, Notification } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { uploadEvidenceImage } = require('../config/media');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed for incident evidence.'));
    }
    cb(null, true);
  },
});

const incidentSchema = z.object({
  incidentType: z.enum([
    'harassment',
    'poor_lighting',
    'unsafe_area',
    'stalking',
    'suspicious_activity',
    'other',
  ]),
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(2000),
  locationAddress: z.string().max(300).optional().default(''),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  mediaBase64: z.string().max(1500000).optional(),
});

router.use(requireAuth);

router.post(
  '/',
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const parsed = incidentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }

    const { incidentType, title, description, locationAddress, latitude, longitude, mediaBase64 } =
      parsed.data;

    let mediaUrl = '';
    let mediaPublicId = '';

    if (req.file) {
      const uploaded = await uploadEvidenceImage(req.file);
      mediaUrl = uploaded.mediaUrl;
      mediaPublicId = uploaded.mediaPublicId;
    } else if (mediaBase64 && mediaBase64.startsWith('data:image/')) {
      mediaUrl = mediaBase64;
      mediaPublicId = 'inline-base64';
    }

    const report = await IncidentReport.create({
      userId: req.user._id,
      incidentType,
      title,
      description,
      locationAddress,
      coordinates: { type: 'Point', coordinates: [longitude, latitude] },
      mediaUrl,
      mediaPublicId,
      status: 'pending',
    });

    await Notification.create({
      userId: req.user._id,
      title: 'Incident Report Submitted',
      message: `Your report "${title}" has been logged for moderator verification.`,
      type: 'incident',
      metadata: { reportId: report._id },
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('incident:new', { report });
    }

    res.status(201).json({ report });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope;
    const filter =
      scope === 'mine'
        ? { userId: req.user._id }
        : { status: { $in: ['verified', 'resolved'] } };

    const reports = await IncidentReport.find(filter)
      .populate('userId', 'fullName')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ reports });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const report = await IncidentReport.findById(req.params.id).populate('userId', 'fullName');
    if (!report) {
      return res.status(404).json({ error: 'Incident report not found.' });
    }
    const updates = await ReportUpdate.find({ reportId: report._id })
      .populate('updatedBy', 'fullName designation')
      .sort({ createdAt: -1 });
    res.json({ report, updates });
  })
);

module.exports = router;
