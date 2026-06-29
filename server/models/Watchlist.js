/**
 * Watchlist Model
 */
const mongoose = require('mongoose');

const WatchlistSchema = new mongoose.Schema({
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
  addedAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure a user can only watch an auction once
WatchlistSchema.index({ user: 1, auction: 1 }, { unique: true });

module.exports = mongoose.model('Watchlist', WatchlistSchema);
