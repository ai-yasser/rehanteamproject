const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { SOSAlert, EmergencyContact, Location, Notification, User } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { encryptPayload } = require('../utils/crypto');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const triggerSosSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().max(300).optional().default(''),
  triggerSource: z.enum(['button', 'offline_sync', 'shake']).optional().default('button'),
  offlineQueuedAt: z.string().datetime().optional().nullable(),
  notes: z.string().max(500).optional().default(''),
});

const streamLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().max(300).optional().default(''),
});

router.use(requireAuth);

router.post(
  '/trigger',
  validateBody(triggerSosSchema),
  asyncHandler(async (req, res) => {
    const { latitude, longitude, address, triggerSource, offlineQueuedAt, notes } =
      req.validatedBody;

    const encrypted = encryptPayload({ latitude, longitude, address, userId: req.user._id });
    const contacts = await EmergencyContact.find({ userId: req.user._id });

    const notifiedContacts = contacts.map((c) => ({
      contactId: c._id,
      name: c.name,
      phone: c.phone,
      channel: triggerSource === 'offline_sync' ? 'sms_fallback' : 'socket',
    }));

    const initialLoc = { latitude, longitude, address, encryptedPayload: encrypted };

    const alert = await SOSAlert.create({
      userId: req.user._id,
      status: 'active',
      triggerSource,
      initialLocation: initialLoc,
      locationStream: [{ ...initialLoc, recordedAt: new Date() }],
      notifiedContacts,
      offlineQueuedAt: offlineQueuedAt ? new Date(offlineQueuedAt) : null,
      notes,
    });

    await Location.create({
      userId: req.user._id,
      coordinates: { type: 'Point', coordinates: [longitude, latitude] },
      encryptedPayload: encrypted,
      address,
      locationType: 'sos',
    });

    await Notification.create({
      userId: req.user._id,
      title: 'SOS Emergency Broadcast Sent',
      message: `Alert dispatched with GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) to ${contacts.length} contact(s) and Safety Command.`,
      type: 'sos',
      metadata: { sosId: alert._id },
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('sos:new', {
        alert: {
          ...alert.toObject(),
          user: {
            id: req.user._id,
            fullName: req.user.fullName,
            phone: req.user.phone,
            email: req.user.email,
          },
        },
      });
    }

    res.status(201).json({ alert, notifiedCount: notifiedContacts.length });
  })
);

router.post(
  '/:id/location',
  validateBody(streamLocationSchema),
  asyncHandler(async (req, res) => {
    const { latitude, longitude, address } = req.validatedBody;
    const alert = await SOSAlert.findOne({ _id: req.params.id, userId: req.user._id });
    if (!alert) {
      return res.status(404).json({ error: 'SOS alert not found.' });
    }
    if (alert.status === 'resolved' || alert.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot stream location to a closed SOS alert.' });
    }

    const encrypted = encryptPayload({ latitude, longitude, address, sosId: alert._id });
    const entry = {
      latitude,
      longitude,
      address,
      encryptedPayload: encrypted,
      recordedAt: new Date(),
    };

    alert.locationStream.push(entry);
    await alert.save();

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('sos:location', {
        sosId: alert._id,
        userId: req.user._id,
        entry,
      });
    }

    res.json({ sosId: alert._id, streamLength: alert.locationStream.length, entry });
  })
);

router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const userWithPins = await User.findById(req.user._id).select('+safetyPinHash +duressPinHash');
    const providedPin = req.body?.pin ? String(req.body.pin).trim() : '';

    if (userWithPins?.safetyPinHash) {
      if (!providedPin) {
        return res.status(403).json({
          error: '4-digit Safety PIN required to cancel an active SOS alert.',
          requiresPin: true,
        });
      }

      // Check Silent Duress PIN first: visually shows cancelled to attacker while keeping SOS active!
      if (userWithPins.duressPinHash) {
        const isDuress = await bcrypt.compare(providedPin, userWithPins.duressPinHash);
        if (isDuress) {
          const activeAlert = await SOSAlert.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id, status: { $in: ['active', 'acknowledged'] } },
            { notes: 'SILENT DURESS PIN USED — KEEP DISPATCH ACTIVE' },
            { new: true }
          );
          if (!activeAlert) {
            return res.status(404).json({ error: 'Active SOS alert not found.' });
          }
          const io = req.app.get('io');
          if (io) {
            io.to('admin-room').emit('sos:duress', { sosId: activeAlert._id, userId: req.user._id });
          }
          return res.json({
            duressSilent: true,
            alert: { ...activeAlert.toObject(), status: 'cancelled' },
          });
        }
      }

      const validPin = await bcrypt.compare(providedPin, userWithPins.safetyPinHash);
      if (!validPin) {
        return res.status(403).json({ error: 'Incorrect 4-digit Safety PIN.', requiresPin: true });
      }
    }

    const alert = await SOSAlert.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, status: { $in: ['active', 'acknowledged'] } },
      { status: 'cancelled', resolvedAt: new Date(), resolvedBy: req.user._id },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ error: 'Active SOS alert not found.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin-room').emit('sos:status', { sosId: alert._id, status: 'cancelled' });
    }

    res.json({ alert });
  })
);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const alerts = await SOSAlert.find({ userId: req.user._id })
      .sort({ alertTime: -1 })
      .limit(30);
    res.json({ alerts });
  })
);

module.exports = router;
