/**
 * Auction Controller
 */
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Watchlist = require('../models/Watchlist');
const User = require('../models/User');

// ─── Create Auction ───────────────────────────────────────────────────────────
exports.createAuction = async (req, res) => {
  try {
    const {
      title, description, category, condition,
      startingBid, reservePrice, duration,
      shippingCost, requiresDeposit, depositAmount
    } = req.body;

    const images = req.files ? req.files.map(f => f.filename) : [];
    if (images.length === 0) {
      return res.status(400).json({ error: 'At least one image is required.' });
    }

    const hours = parseInt(duration) || 24;
    const endTime = new Date(Date.now() + hours * 60 * 60 * 1000);

    const auction = await Auction.create({
      title, description, category, condition,
      images,
      startingBid: Number(startingBid),
      currentBid: Number(startingBid),
      reservePrice: Number(reservePrice) || 0,
      seller: req.user._id,
      endTime,
      shippingCost: Number(shippingCost) || 0,
      requiresDeposit: requiresDeposit === 'true',
      depositAmount: Number(depositAmount) || 0
    });

    res.status(201).json({ message: 'Auction created!', auction });
  } catch (err) {
    console.error('Create auction error:', err);
    res.status(500).json({ error: 'Failed to create auction.' });
  }
};

// ─── Get All Active Auctions (with search/filter) ────────────────────────────
exports.getAuctions = async (req, res) => {
  try {
    const {
      search, category, minPrice, maxPrice,
      sort = 'newest', page = 1, limit = 12
    } = req.query;

    const filter = { status: 'active', approved: true, endTime: { $gt: new Date() } };

    if (search) filter.$text = { $search: search };
    if (category) filter.category = category;
    if (minPrice || maxPrice) {
      filter.currentBid = {};
      if (minPrice) filter.currentBid.$gte = Number(minPrice);
      if (maxPrice) filter.currentBid.$lte = Number(maxPrice);
    }

    let sortObj = { createdAt: -1 }; // newest
    if (sort === 'ending') sortObj = { endTime: 1 };
    if (sort === 'popular') sortObj = { views: -1 };
    if (sort === 'price_asc') sortObj = { currentBid: 1 };
    if (sort === 'price_desc') sortObj = { currentBid: -1 };

    const skip = (Number(page) - 1) * Number(limit);
    const [auctions, total] = await Promise.all([
      Auction.find(filter)
        .populate('seller', 'name profileImage')
        .sort(sortObj)
        .skip(skip)
        .limit(Number(limit)),
      Auction.countDocuments(filter)
    ]);

    res.json({ auctions, total, pages: Math.ceil(total / Number(limit)), page: Number(page) });
  } catch (err) {
    console.error('Get auctions error:', err);
    res.status(500).json({ error: 'Failed to fetch auctions.' });
  }
};

// ─── Get Single Auction ───────────────────────────────────────────────────────
exports.getAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id)
      .populate('seller', 'name profileImage email')
      .populate('winner', 'name email');

    if (!auction) return res.status(404).json({ error: 'Auction not found.' });

    // Increment view count
    auction.views += 1;
    await auction.save();

    const bids = await Bid.find({ auction: auction._id })
      .populate('bidder', 'name profileImage')
      .sort({ date: -1 })
      .limit(50);

    // Check if current user watches this auction
    let isWatched = false;
    if (req.user) {
      const watched = await Watchlist.findOne({ user: req.user._id, auction: auction._id });
      isWatched = !!watched;
    }

    res.json({ auction, bids, isWatched });
  } catch (err) {
    console.error('Get auction error:', err);
    res.status(500).json({ error: 'Failed to fetch auction.' });
  }
};

// ─── Place Bid ────────────────────────────────────────────────────────────────
exports.placeBid = async (req, res) => {
  try {
    const { amount, maxAmount } = req.body;
    const auction = await Auction.findById(req.params.id).populate('seller');

    if (!auction) return res.status(404).json({ error: 'Auction not found.' });
    if (auction.status !== 'active') return res.status(400).json({ error: 'Auction is not active.' });
    if (new Date() > auction.endTime) return res.status(400).json({ error: 'Auction has ended.' });
    if (auction.seller._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'Sellers cannot bid on their own auctions.' });
    }

    const bidAmount = Number(amount);
    const minBid = auction.currentBid > 0 ? auction.currentBid + 1 : auction.startingBid;

    if (bidAmount < minBid) {
      return res.status(400).json({ error: `Bid must be at least ₹${minBid}.` });
    }

    // Create the bid
    const bid = await Bid.create({
      auction: auction._id,
      bidder: req.user._id,
      amount: bidAmount,
      maxAmount: Number(maxAmount) || 0,
      isProxyBid: !!maxAmount
    });

    // Update auction's current bid
    auction.currentBid = bidAmount;

    // Extend auction if bid placed in last 30 seconds
    const timeLeft = auction.endTime - Date.now();
    if (timeLeft < 30000) {
      auction.endTime = new Date(Date.now() + 2 * 60 * 1000); // +2 minutes
    }

    await auction.save();

    // Notify previous highest bidder
    const previousBids = await Bid.find({ auction: auction._id, bidder: { $ne: req.user._id } })
      .sort({ amount: -1 })
      .limit(1)
      .populate('bidder');

    if (previousBids.length > 0) {
      const prevBidder = previousBids[0].bidder;
      await User.findByIdAndUpdate(prevBidder._id, {
        $push: {
          notifications: {
            message: `You have been outbid on "${auction.title}". Current bid: ₹${bidAmount}`,
            read: false
          }
        }
      });
    }

    const populatedBid = await Bid.findById(bid._id).populate('bidder', 'name profileImage');
    res.json({ message: 'Bid placed successfully!', bid: populatedBid, auction });
  } catch (err) {
    console.error('Place bid error:', err);
    res.status(500).json({ error: 'Failed to place bid.' });
  }
};

// ─── Proxy Bid (auto-bid) ─────────────────────────────────────────────────────
exports.proxyBid = async (req, res) => {
  try {
    const { maxAmount } = req.body;
    const auction = await Auction.findById(req.params.id);
    if (!auction || auction.status !== 'active') {
      return res.status(400).json({ error: 'Auction not available.' });
    }

    const max = Number(maxAmount);
    if (max <= auction.currentBid) {
      return res.status(400).json({ error: `Maximum bid must exceed current bid of ₹${auction.currentBid}.` });
    }

    // Bid just one increment above current
    const autoBidAmount = auction.currentBid + 1;
    const bid = await Bid.create({
      auction: auction._id,
      bidder: req.user._id,
      amount: autoBidAmount,
      maxAmount: max,
      isProxyBid: true
    });

    auction.currentBid = autoBidAmount;
    await auction.save();

    const populatedBid = await Bid.findById(bid._id).populate('bidder', 'name profileImage');
    res.json({ message: 'Proxy bid set!', bid: populatedBid, auction });
  } catch (err) {
    console.error('Proxy bid error:', err);
    res.status(500).json({ error: 'Failed to set proxy bid.' });
  }
};

// ─── Edit Auction ─────────────────────────────────────────────────────────────
exports.editAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });
    if (auction.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorised.' });
    }

    const { title, description, shippingCost } = req.body;
    if (title) auction.title = title;
    if (description) auction.description = description;
    if (shippingCost !== undefined) auction.shippingCost = Number(shippingCost);

    await auction.save();
    res.json({ message: 'Auction updated.', auction });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update auction.' });
  }
};

// ─── Delete Auction ───────────────────────────────────────────────────────────
exports.deleteAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });
    const isOwner = auction.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Not authorised.' });

    await auction.deleteOne();
    await Bid.deleteMany({ auction: req.params.id });
    res.json({ message: 'Auction deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete auction.' });
  }
};

// ─── Pause / Resume Auction ───────────────────────────────────────────────────
exports.toggleAuctionStatus = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ error: 'Not found.' });
    if (auction.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorised.' });
    }
    auction.status = auction.status === 'active' ? 'paused' : 'active';
    await auction.save();
    res.json({ message: `Auction ${auction.status}.`, auction });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status.' });
  }
};

// ─── Get Seller's Own Auctions ────────────────────────────────────────────────
exports.getMyAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find({ seller: req.user._id }).sort({ createdAt: -1 });
    res.json({ auctions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch your auctions.' });
  }
};

// ─── Watchlist: Add / Remove ──────────────────────────────────────────────────
exports.toggleWatchlist = async (req, res) => {
  try {
    const existing = await Watchlist.findOne({ user: req.user._id, auction: req.params.id });
    if (existing) {
      await existing.deleteOne();
      return res.json({ message: 'Removed from watchlist.', watched: false });
    }
    await Watchlist.create({ user: req.user._id, auction: req.params.id });
    res.json({ message: 'Added to watchlist.', watched: true });
  } catch (err) {
    res.status(500).json({ error: 'Watchlist error.' });
  }
};

// ─── Get Watchlist ────────────────────────────────────────────────────────────
exports.getWatchlist = async (req, res) => {
  try {
    const items = await Watchlist.find({ user: req.user._id })
      .populate({
        path: 'auction',
        populate: { path: 'seller', select: 'name' }
      })
      .sort({ addedAt: -1 });
    res.json({ watchlist: items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch watchlist.' });
  }
};
