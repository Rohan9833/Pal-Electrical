const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signToken(user, extra = {}) {
  return jwt.sign({ id: user._id.toString(), role: user.role, ...extra }, env.JWT_SECRET, { expiresIn: extra.impersonatedBy ? '2h' : '30d' });
}
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login required' });
  try { req.auth = jwt.verify(token, env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) { try { req.auth = jwt.verify(header.slice(7), env.JWT_SECRET); } catch { /* guest */ } }
  next();
}
const adminOnly = (req, res, next) => (req.auth && req.auth.role === 'admin' && !req.auth.impersonatedBy)
  ? next() : res.status(403).json({ error: 'Admin only' });

// Admin routes: logged-in admin only, and never via an impersonation token.
const admin = [auth, adminOnly];

module.exports = { signToken, auth, optionalAuth, adminOnly, admin };
