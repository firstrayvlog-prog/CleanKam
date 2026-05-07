// Payment routes for subscribers are in src/routes/subscribers.js under /payments/*
// This file is kept as a stub in case payment webhooks from Razorpay are needed
// at a separate path (e.g. /api/payments/webhook).

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const prisma = require('../config/database');

/**
 * POST /api/payments/webhook
 * Razorpay webhook endpoint (no auth – verified by signature header).
 * Configure this URL in your Razorpay dashboard under Webhooks.
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res, next) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.warn('[WEBHOOK] RAZORPAY_WEBHOOK_SECRET not set – skipping signature check.');
    } else {
      const signature = req.headers['x-razorpay-signature'];
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(req.body)
        .digest('hex');

      if (signature !== expectedSignature) {
        return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
      }
    }

    const event = JSON.parse(req.body.toString());
    const eventType = event.event;

    if (eventType === 'payment.captured') {
      const payment = event.payload.payment.entity;
      const orderId = payment.order_id;
      const paymentId = payment.id;

      // Update payment status
      await prisma.payment.updateMany({
        where: { razorpayOrderId: orderId, status: 'pending' },
        data: { razorpayPaymentId: paymentId, status: 'completed' },
      });

      console.log(`[WEBHOOK] Payment captured for order ${orderId}`);
    }

    if (eventType === 'payment.failed') {
      const payment = event.payload.payment.entity;
      const orderId = payment.order_id;

      await prisma.payment.updateMany({
        where: { razorpayOrderId: orderId, status: 'pending' },
        data: { status: 'failed' },
      });

      console.log(`[WEBHOOK] Payment failed for order ${orderId}`);
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
