/**
 * Auction Routes
 */
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/auctionController');
const { ensureAuth } = require('../middleware/auth');
const { uploadAuctionImages } = require('../middleware/upload');

// Public
router.get('/', ctrl.getAuctions);
router.get('/:id', ctrl.getAuction);

// Protected
router.post('/', ensureAuth, uploadAuctionImages, ctrl.createAuction);
router.put('/:id', ensureAuth, ctrl.editAuction);
router.delete('/:id', ensureAuth, ctrl.deleteAuction);
router.patch('/:id/toggle', ensureAuth, ctrl.toggleAuctionStatus);

// Bidding
router.post('/:id/bid', ensureAuth, ctrl.placeBid);
router.post('/:id/proxy-bid', ensureAuth, ctrl.proxyBid);

// Watchlist
router.post('/:id/watch', ensureAuth, ctrl.toggleWatchlist);
router.get('/user/watchlist', ensureAuth, ctrl.getWatchlist);

// Seller's auctions
router.get('/user/mine', ensureAuth, ctrl.getMyAuctions);

module.exports = router;
