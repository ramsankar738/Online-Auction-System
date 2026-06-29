/**
 * Payment Routes
 */
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/paymentController');
const { ensureAuth } = require('../middleware/auth');

// Stripe webhook (raw body - registered in app.js before json parser)
router.post('/webhook', ctrl.webhook);

// Protected
router.post('/checkout/:auctionId', ensureAuth, ctrl.createCheckout);
router.post('/deposit/:auctionId', ensureAuth, ctrl.createDeposit);
router.get('/transaction/:auctionId', ensureAuth, ctrl.getTransaction);
router.get('/my-transactions', ensureAuth, ctrl.getMyTransactions);

module.exports = router;
