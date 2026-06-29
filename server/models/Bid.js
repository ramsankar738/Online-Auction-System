/**
 * Bid Model
 */
const mongoose = require('mongoose');

const BidSchema = new mongoose.Schema({
  auction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Auction',
    required: true
  },
  bidder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  // Proxy / maximum bid set by the user
  maxAmount: {
    type: Number,
    default: 0
  },
  isProxyBid: {
    type: Boolean,
    default: false
  },
  date: {
    type: Date,
    default: Date.now
  }
});

BidSchema.index({ auction: 1, date: -1 });

module.exports = mongoose.model('Bid', BidSchema);
