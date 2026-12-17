const express = require('express');
const { z } = require('zod');
const { EmergencyContact } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const contactSchema = z.object({
  name: z.string().min(2).max(100),
  relationship: z.string().min(2).max(60),
  phone: z.string().min(7).max(25),
  isPrimary: z.boolean().optional().default(false),
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const contacts = await EmergencyContact.find({ userId: req.user._id }).sort({
      isPrimary: -1,
      createdAt: -1,
    });
    res.json({ contacts });
  })
);

router.post(
  '/',
  validateBody(contactSchema),
  asyncHandler(async (req, res) => {
    const count = await EmergencyContact.countDocuments({ userId: req.user._id });
    if (count >= 5) {
      return res.status(400).json({ error: 'Maximum of 5 emergency contacts allowed.' });
    }
    if (req.validatedBody.isPrimary) {
      await EmergencyContact.updateMany({ userId: req.user._id }, { isPrimary: false });
    }
    const contact = await EmergencyContact.create({
      ...req.validatedBody,
      userId: req.user._id,
    });
    res.status(201).json({ contact });
  })
);

router.put(
  '/:id',
  validateBody(contactSchema.partial()),
  asyncHandler(async (req, res) => {
    if (req.validatedBody.isPrimary) {
      await EmergencyContact.updateMany({ userId: req.user._id }, { isPrimary: false });
    }
    const contact = await EmergencyContact.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      req.validatedBody,
      { new: true, runValidators: true }
    );
    if (!contact) {
      return res.status(404).json({ error: 'Emergency contact not found.' });
    }
    res.json({ contact });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const deleted = await EmergencyContact.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Emergency contact not found.' });
    }
    res.json({ message: 'Contact deleted.' });
  })
);

module.exports = router;
