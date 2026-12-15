const bcrypt = require('bcryptjs');
const { User } = require('../models');
const env = require('../config/env');
const { signToken } = require('../middleware/auth');
const { wrap, bad } = require('../middleware/error');
const { publicUser } = require('../utils/helpers');

exports.register = wrap(async (req, res) => {
  const { name = '', mobile = '', password = '' } = req.body || {};
  if (!/^[6-9]\d{9}$/.test(String(mobile).trim())) throw bad('Enter a valid 10-digit mobile number');
  if (String(password).length < 6) throw bad('Password must be at least 6 characters');
  if (await User.findOne({ mobile: String(mobile).trim() })) throw bad('Mobile number already registered. Please login.');
  const user = await User.create({ name: String(name).trim(), mobile: String(mobile).trim(), passwordHash: await bcrypt.hash(String(password), 10), role: 'customer' });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

exports.login = wrap(async (req, res) => {
  const { mobile = '', password = '' } = req.body || {};
  const user = await User.findOne({ mobile: String(mobile).trim() }).select('+passwordHash');
  if (!user || !user.passwordHash || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong mobile number or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

exports.googleLogin = wrap(async (req, res) => {
  if (!env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'Google login is not configured yet' });
  const { credential = '' } = req.body || {};
  if (!credential) throw bad('Missing Google credential');
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  const info = await r.json().catch(() => ({}));
  if (!r.ok || info.aud !== env.GOOGLE_CLIENT_ID) return res.status(401).json({ error: 'Invalid Google login' });
  let user = await User.findOne({ $or: [{ googleId: info.sub }, { email: info.email }] });
  if (!user) user = await User.create({ name: info.name || '', email: info.email || '', googleId: info.sub, role: 'customer' });
  else if (!user.googleId) { user.googleId = info.sub; await user.save(); }
  res.json({ token: signToken(user), user: publicUser(user) });
});

exports.getMe = wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user), impersonatedBy: req.auth.impersonatedBy || null });
});

exports.updateMe = wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { name, mobile, email, password } = req.body || {};
  if (name !== undefined) user.name = String(name).trim();
  if (email !== undefined) user.email = String(email).trim().toLowerCase();
  if (mobile !== undefined && String(mobile).trim() !== user.mobile) {
    if (!/^[6-9]\d{9}$/.test(String(mobile).trim())) throw bad('Enter a valid 10-digit mobile number');
    if (await User.findOne({ mobile: String(mobile).trim(), _id: { $ne: user._id } })) throw bad('Mobile number already used by another account');
    user.mobile = String(mobile).trim();
  }
  if (password) {
    if (String(password).length < 6) throw bad('Password must be at least 6 characters');
    user.passwordHash = await bcrypt.hash(String(password), 10);
  }
  await user.save();
  res.json({ user: publicUser(user) });
});

exports.addAddress = wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  const { label = 'Home', name = '', mobile = '', address = '', area = '', pincode = '', lat, lng } = req.body || {};
  if (!address.trim()) throw bad('Address is required');
  user.addresses.push({ label, name, mobile, address, area, pincode, lat, lng });
  await user.save();
  res.status(201).json({ user: publicUser(user) });
});

exports.deleteAddress = wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  user.addresses = user.addresses.filter((a) => a._id.toString() !== req.params.addressId);
  await user.save();
  res.json({ user: publicUser(user) });
});
