/**
 * User Routes
 */
const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { uploadProfileImage } = require('../middleware/upload');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const bcrypt = require('bcrypt');

// ─── Get Profile ──────────────────────────────────────────────────────────────
router.get('/profile', ensureAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    const transactions = await Transaction.find({
      $or: [{ buyer: req.user._id }, { seller: req.user._id }]
    })
      .populate('auction', 'title images')
      .sort({ createdAt: -1 })
      .limit(10);
    res.json({ user, transactions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// ─── Update Profile ───────────────────────────────────────────────────────────
router.put('/profile', ensureAuth, uploadProfileImage, async (req, res) => {
  try {
    const { name, phone, bio } = req.body;
    const update = {};
    if (name) update.name = name.trim();
    if (phone) update.phone = phone.trim();
    if (bio !== undefined) update.bio = bio;
    if (req.file) update.profileImage = req.file.filename;

    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select('-password');
    res.json({ message: 'Profile updated.', user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ─── Change Password ──────────────────────────────────────────────────────────
router.put('/password', ensureAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Current password is incorrect.' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

// ─── Get Notifications ────────────────────────────────────────────────────────
router.get('/notifications', ensureAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('notifications');
    res.json({ notifications: user.notifications.reverse() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
});

// ─── Mark Notifications Read ──────────────────────────────────────────────────
router.put('/notifications/read', ensureAuth, async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user._id },
      { $set: { 'notifications.$[].read': true } }
    );
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// ─── Become Seller ────────────────────────────────────────────────────────────
router.put('/become-seller', ensureAuth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { role: 'seller' },
      { new: true }
    ).select('-password');
    res.json({ message: 'You are now a seller!', user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update role.' });
  }
});

module.exports = router;
