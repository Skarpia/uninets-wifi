// ============================================================================
// Manual M-Pesa billing route.
// Client pays via PayBill directly, then submits the M-Pesa transaction code
// here. We record it and activate/renew their subscription immediately.
//
// This is a STUB — the marked TODOs need your actual DB models/auth
// middleware wired in. I don't have your backend structure (server.js,
// models, existing routes) so I've kept this self-contained and mountable:
//
//   const billingManual = require('./billingManual');
//   app.use('/api/billing', billingManual);
//
// Send me your models (User/Subscription/Payment) and server.js and I'll
// wire this in precisely instead of leaving TODOs.
// ============================================================================

const express = require('express');
const router = express.Router();

// TODO: replace with your actual auth middleware (e.g. from auth.js's JWT)
// const { requireAuth } = require('./middleware/auth');

// TODO: replace with your actual DB models
// const Payment = require('./models/Payment');
// const Subscription = require('./models/Subscription');
// const User = require('./models/User');

// Basic M-Pesa confirmation code format check: 10 alphanumeric chars, e.g. QGH7XXXXR1
const MPESA_CODE_REGEX = /^[A-Z0-9]{10}$/;

/**
 * POST /api/billing/verify-payment
 * Body: { transactionCode, amount, phoneNumber, planId? }
 *
 * Flow:
 *  1. Validate the transaction code format.
 *  2. Ensure this code hasn't been used before (prevent replay/reuse).
 *  3. Record the payment.
 *  4. Activate/renew the subscription.
 *  5. Return success — frontend shows "activated" and redirects.
 *
 * NOTE: This trusts the manually-entered code without cross-checking against
 * Safaricom, since full Daraja credentials (passkey, verified callback URL)
 * aren't set up yet. Once available, add a call to the M-Pesa Transaction
 * Status Query API here before activating, to prevent someone entering a
 * fake or someone else's code.
 */
router.post('/verify-payment', /* requireAuth, */ async (req, res) => {
  try {
    const { transactionCode, amount, phoneNumber, planId, fullName } = req.body;

    if (!transactionCode || !amount) {
      return res.status(400).json({ message: 'Transaction code and amount are required.' });
    }

    const code = String(transactionCode).trim().toUpperCase();

    if (!MPESA_CODE_REGEX.test(code)) {
      return res.status(400).json({
        message: 'That doesn\'t look like a valid M-Pesa transaction code. Please check the SMS and try again.'
      });
    }

    // TODO: check for duplicate/reused code
    // const existing = await Payment.findOne({ transactionCode: code });
    // if (existing) {
    //   return res.status(409).json({ message: 'This transaction code has already been used.' });
    // }

    // TODO: persist the payment record
    // const payment = await Payment.create({
    //   userId: req.user?.id,
    //   transactionCode: code,
    //   amount,
    //   phoneNumber,
    //   planId,
    //   fullName,
    //   status: 'confirmed_manual',
    //   confirmedAt: new Date()
    // });

    // TODO: activate or renew the subscription
    // const subscription = await Subscription.findOneAndUpdate(
    //   { userId: req.user?.id },
    //   {
    //     planId,
    //     status: 'active',
    //     activatedAt: new Date(),
    //     // extend by billing period, e.g. 30 days from now or from current expiry:
    //     expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    //   },
    //   { upsert: true, new: true }
    // );

    return res.status(200).json({
      message: 'Payment confirmed. Your internet is now active.',
      // payment,
      // subscription
    });
  } catch (error) {
    console.error('verify-payment error:', error);
    return res.status(500).json({ message: 'Something went wrong confirming your payment. Please try again or contact support.' });
  }
});

module.exports = router;