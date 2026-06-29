/**
 * Authentication Middleware
 */

// Ensure user is logged in
exports.ensureAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ error: 'Please log in to continue.' });
};

// Ensure user is NOT logged in (for login/register pages)
exports.ensureGuest = (req, res, next) => {
  if (!req.isAuthenticated()) return next();
  res.status(400).json({ error: 'Already logged in.' });
};
