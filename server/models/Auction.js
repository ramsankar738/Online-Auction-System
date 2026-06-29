/**
 * Auction Model
 */
const mongoose = require('mongoose');

const AuctionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Auction title is required'],
    trim: true,
    maxlength: 120
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    maxlength: 2000
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['Electronics', 'Fashion', 'Collectibles', 'Art', 'Jewellery', 'Vehicles', 'Real Estate', 'Books', 'Sports', 'Other']
  },
  condition: {
    type: String,
    enum: ['New', 'Like New', 'Good', 'Fair', 'Poor'],
    default: 'Good'
  },
  images: [String], // filenames stored in /uploads
  startingBid: {
    type: Number,
    required: [true, 'Starting bid is required'],
    min: 1
  },
  currentBid: {
    type: Number,
    default: 0
  },
  reservePrice: {
    type: Number,
    default: 0 // 0 means no reserve
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  winner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'paused', 'closed', 'cancelled'],
    default: 'active'
  },
  startTime: {
    type: Date,
    default: Date.now
  },
  endTime: {
    type: Date,
    required: [true, 'End time is required']
  },
  shippingCost: {
    type: Number,
    default: 0
  },
  requiresDeposit: {
    type: Boolean,
    default: false
  },
  depositAmount: {
    type: Number,
    default: 0
  },
  views: {
    type: Number,
    default: 0
  },
  approved: {
    type: Boolean,
    default: true // admin can set to false to hold for review
  }
}, { timestamps: true });

// Index for fast search
AuctionSchema.index({ title: 'text', description: 'text' });
AuctionSchema.index({ status: 1, endTime: 1 });

module.exports = mongoose.model('Auction', AuctionSchema);
