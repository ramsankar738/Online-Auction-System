/**
 * Transaction Model - records successful payments
 */
const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  auction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Auction',
    required: true
  },
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  shippingCost: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  stripePaymentIntentId: {
    type: String,
    default: ''
  },
  stripeChargeId: {
    type: String,
    default: ''
  },
  receipt: {
    type: String,
    default: ''
  },
  // Payout to seller
  sellerPaid: {
    type: Boolean,
    default: false
  },
  sellerPaidAt: {
    type: Date
  }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', TransactionSchema);
