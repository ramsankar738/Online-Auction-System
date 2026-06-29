/**
 * Admin Routes
 */
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/adminController');
const { ensureAuth } = require('../middleware/auth');
const { ensureAdmin } = require('../middleware/admin');

const protect = [ensureAuth, ensureAdmin];

router.get('/dashboard', ...protect, ctrl.getDashboard);
router.get('/users', ...protect, ctrl.getUsers);
router.delete('/users/:id', ...protect, ctrl.deleteUser);
router.put('/users/:id/verify', ...protect, ctrl.verifySeller);
router.get('/auctions', ...protect, ctrl.getAuctions);
router.put('/auctions/:id/approve', ...protect, ctrl.approveAuction);
router.get('/transactions', ...protect, ctrl.getTransactions);
router.get('/analytics', ...protect, ctrl.getAnalytics);

module.exports = router;
