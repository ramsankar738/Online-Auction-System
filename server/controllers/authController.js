/**
 * Authentication Controller
 */
const bcrypt = require('bcrypt');
const passport = require('passport');
const User = require('../models/User');

// ─── Register ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Validate
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(400).json({ error: 'Email already registered.' });

    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase(),
      password: hash,
      role: role === 'seller' ? 'seller' : 'buyer'
    });

    // Auto-login after register
    req.login(user, (err) => {
      if (err) return res.status(500).json({ error: 'Login after register failed.' });
      res.status(201).json({
        message: 'Account created successfully!',
        user: { id: user._id, name: user.name, email: user.email, role: user.role }
      });
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────
exports.login = (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info.message || 'Invalid credentials.' });

    req.login(user, (err) => {
      if (err) return next(err);
      res.json({
        message: 'Logged in successfully!',
        user: { id: user._id, name: user.name, email: user.email, role: user.role }
      });
    });
  })(req, res, next);
};

// ─── Logout ───────────────────────────────────────────────────────────────────
exports.logout = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.json({ message: 'Logged out successfully.' });
  });
};

// ─── Get current logged-in user ───────────────────────────────────────────────
exports.getMe = (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated.' });
  res.json({ user: req.user });
};
