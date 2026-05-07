const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const prisma = require('../../config/database');
const adminAuth = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/errorHandler');

router.use(adminAuth);

// ─── GET /api/admin/schedules ──────────────────────────────────────────────
// Returns a full weekly table: all wards × all days
router.get('/', async (req, res, next) => {
  try {
    const schedules = await prisma.schedule.findMany({
      orderBy: [{ ward: 'asc' }, { dayOfWeek: 'asc' }],
    });
    return res.status(200).json({ success: true, data: schedules });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/admin/schedules ──────────────────────────────────────────────
// Update (or create) a schedule entry for a given ward + dayOfWeek
router.put(
  '/',
  [
    body('ward').isInt({ min: 1, max: 4 }).withMessage('Ward must be 1-4.'),
    body('dayOfWeek').isInt({ min: 0, max: 6 }).withMessage('Day of week must be 0-6.'),
    body('timeSlot')
      .trim()
      .matches(/^\d{2}:\d{2}-\d{2}:\d{2}$/)
      .withMessage('Time slot format must be HH:MM-HH:MM.'),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { ward, dayOfWeek, timeSlot, isActive } = req.body;

      const existing = await prisma.schedule.findFirst({
        where: { ward: parseInt(ward, 10), dayOfWeek: parseInt(dayOfWeek, 10) },
      });

      let schedule;
      if (existing) {
        schedule = await prisma.schedule.update({
          where: { id: existing.id },
          data: {
            timeSlot,
            isActive: isActive !== undefined ? isActive : existing.isActive,
          },
        });
      } else {
        schedule = await prisma.schedule.create({
          data: {
            ward: parseInt(ward, 10),
            dayOfWeek: parseInt(dayOfWeek, 10),
            timeSlot,
            isActive: isActive !== undefined ? isActive : true,
          },
        });
      }

      return res.status(200).json({ success: true, message: 'Schedule updated.', data: schedule });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/admin/schedules/pickup ─────────────────────────────────────
// Mark a pickup as completed or missed
router.post(
  '/pickup',
  [
    body('scheduleId').notEmpty().withMessage('Schedule ID is required.'),
    body('scheduledDate').isISO8601().withMessage('Scheduled date must be ISO 8601.'),
    body('status')
      .isIn(['completed', 'missed', 'scheduled'])
      .withMessage('Status must be completed, missed, or scheduled.'),
    body('notes').optional().isString(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { scheduleId, scheduledDate, status, notes } = req.body;

      const schedule = await prisma.schedule.findUnique({ where: { id: scheduleId } });
      if (!schedule) {
        return res.status(404).json({ success: false, message: 'Schedule not found.' });
      }

      // Check if pickup record exists for this date
      const existingPickup = await prisma.pickup.findFirst({
        where: {
          scheduleId,
          scheduledDate: new Date(scheduledDate),
        },
      });

      let pickup;
      if (existingPickup) {
        pickup = await prisma.pickup.update({
          where: { id: existingPickup.id },
          data: {
            status,
            notes: notes || existingPickup.notes,
            completedAt: status === 'completed' ? new Date() : null,
          },
        });
      } else {
        pickup = await prisma.pickup.create({
          data: {
            scheduleId,
            scheduledDate: new Date(scheduledDate),
            status,
            notes: notes || null,
            completedAt: status === 'completed' ? new Date() : null,
          },
        });
      }

      return res.status(200).json({ success: true, message: 'Pickup record updated.', data: pickup });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
