const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const { Location, NearbySafePlace } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { encryptPayload } = require('../utils/crypto');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const shareSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().max(300).optional().default(''),
  locationType: z.enum(['live_share', 'check_in']).optional().default('live_share'),
  durationMinutes: z.number().min(5).max(720).optional().default(60),
});

router.post(
  '/share',
  requireAuth,
  validateBody(shareSchema),
  asyncHandler(async (req, res) => {
    const { latitude, longitude, address, locationType, durationMinutes } = req.validatedBody;
    const shareToken = crypto.randomBytes(12).toString('hex');
    const encryptedPayload = encryptPayload({ latitude, longitude, address });
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

    const location = await Location.create({
      userId: req.user._id,
      coordinates: { type: 'Point', coordinates: [longitude, latitude] },
      encryptedPayload,
      address,
      locationType,
      shareToken,
      expiresAt,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('location:shared', {
        userId: req.user._id,
        fullName: req.user.fullName,
        latitude,
        longitude,
        address,
        createdAt: location.createdAt,
      });
    }

    res.status(201).json({
      location,
      shareToken,
      mapsLink: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`,
    });
  })
);

router.get(
  '/live/:shareToken',
  asyncHandler(async (req, res) => {
    const loc = await Location.findOne({ shareToken: req.params.shareToken }).populate(
      'userId',
      'fullName'
    );
    if (!loc) {
      return res.status(404).json({ error: 'Shared location link not found.' });
    }
    if (loc.expiresAt && loc.expiresAt < new Date()) {
      return res.status(410).json({ error: 'Live location sharing session has expired.' });
    }
    res.json({
      user: loc.userId?.fullName || 'SafeGuard User',
      latitude: loc.coordinates.coordinates[1],
      longitude: loc.coordinates.coordinates[0],
      address: loc.address,
      updatedAt: loc.updatedAt,
    });
  })
);

router.get(
  '/nearby-safe-places',
  requireAuth,
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const maxDistanceMeters = Math.min(Number(req.query.radius || 25000), 100000);

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const places = await NearbySafePlace.find({
        isVerified: true,
        coordinates: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: maxDistanceMeters,
          },
        },
      }).limit(25);
      return res.json({ places });
    }

    const places = await NearbySafePlace.find({ isVerified: true }).sort({ name: 1 }).limit(25);
    res.json({ places });
  })
);

module.exports = router;
