/**
 * Deposit Model - refundable deposits for high-value auctions
 */
const mongoose = require('mongoose');

const DepositSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  auction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Auction',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  stripePaymentIntentId: {
    type: String,
    default: ''
  },
  refundStatus: {
    type: String,
    enum: ['held', 'refunded', 'forfeited'],
    default: 'held'
  },
  refundedAt: {
    type: Date
  }
}, { timestamps: true });

// One deposit per user per auction
DepositSchema.index({ user: 1, auction: 1 }, { unique: true });

module.exports = mongoose.model('Deposit', DepositSchema);
