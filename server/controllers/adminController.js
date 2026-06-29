/**
 * Admin Controller
 */
const User = require('../models/User');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Transaction = require('../models/Transaction');
const Deposit = require('../models/Deposit');

// ─── Dashboard Stats ──────────────────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const [
      totalUsers, totalAuctions, activeAuctions, completedAuctions,
      totalRevenue, recentUsers, recentAuctions
    ] = await Promise.all([
      User.countDocuments(),
      Auction.countDocuments(),
      Auction.countDocuments({ status: 'active' }),
      Auction.countDocuments({ status: 'closed' }),
      Transaction.aggregate([
        { $match: { paymentStatus: 'completed' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]),
      User.find().sort({ createdAt: -1 }).limit(5).select('-password'),
      Auction.find().sort({ createdAt: -1 }).limit(5).populate('seller', 'name')
    ]);

    res.json({
      stats: {
        totalUsers,
        totalAuctions,
        activeAuctions,
        completedAuctions,
        totalRevenue: totalRevenue[0]?.total || 0
      },
      recentUsers,
      recentAuctions
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard.' });
  }
};

// ─── Get All Users ────────────────────────────────────────────────────────────
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
};

// ─── Delete User ──────────────────────────────────────────────────────────────
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
};

// ─── Verify Seller ────────────────────────────────────────────────────────────
exports.verifySeller = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { verified: true },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'Seller verified.', user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to verify seller.' });
  }
};

// ─── Get All Auctions ─────────────────────────────────────────────────────────
exports.getAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find()
      .populate('seller', 'name email')
      .sort({ createdAt: -1 });
    res.json({ auctions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch auctions.' });
  }
};

// ─── Approve / Reject Auction ─────────────────────────────────────────────────
exports.approveAuction = async (req, res) => {
  try {
    const { approved } = req.body;
    const auction = await Auction.findByIdAndUpdate(
      req.params.id,
      { approved },
      { new: true }
    );
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });
    res.json({ message: `Auction ${approved ? 'approved' : 'rejected'}.`, auction });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update auction.' });
  }
};

// ─── Get All Transactions ─────────────────────────────────────────────────────
exports.getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate('auction', 'title')
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .sort({ createdAt: -1 });
    res.json({ transactions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transactions.' });
  }
};

// ─── Analytics ────────────────────────────────────────────────────────────────
exports.getAnalytics = async (req, res) => {
  try {
    // Monthly revenue for the past 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyRevenue = await Transaction.aggregate([
      { $match: { paymentStatus: 'completed', createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Top categories by auction count
    const categoryStats = await Auction.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 }
    ]);

    // Top sellers by total earnings
    const topSellers = await Transaction.aggregate([
      { $match: { paymentStatus: 'completed' } },
      { $group: { _id: '$seller', earnings: { $sum: '$amount' } } },
      { $sort: { earnings: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'seller' } },
      { $unwind: '$seller' },
      { $project: { 'seller.name': 1, 'seller.email': 1, earnings: 1 } }
    ]);

    res.json({ monthlyRevenue, categoryStats, topSellers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
};
