require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { slugify, User, Category, Brand, Product, Banner, Order, Rating, Bill, Image } = require('./models');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const PRIORITY_AREAS = ['andheri east', 'andheri west', 'andheri', 'jogeshwari', 'vile parle', 'powai', 'marol', 'sakinaka'];
const PRIORITY_PINCODES = ['400069', '400093', '400099', '400053', '400058', '400057', '400056', '400076', '400072', '400059', '400060', '400047', '400049', '400102'];
const SHOP = { lat: 19.133737524764538, lng: 72.86980060174882 };

app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true, credentials: true }));
app.use(express.json({ limit: '8mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 1200, standardHeaders: true, legacyHeaders: false }));


// ---- Retryable DB connection (hotel-project lesson: never crash-loop) ----
// Idempotent: concurrent callers share one in-flight connect, and only one
// retry timer is ever pending (serverless cold instances flap otherwise).
let dbState = 'disconnected';
let connecting = null;
let retryTimer = null;
function connectDB() {
  if (!process.env.MONGO_URI) { dbState = 'no-uri'; console.warn('MONGO_URI not set'); return Promise.resolve(false); }
  if (mongoose.connection.readyState === 1) { dbState = 'connected'; return Promise.resolve(true); }
  if (connecting) return connecting;
  connecting = mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 })
    .then(() => { dbState = 'connected'; console.log('MongoDB connected'); return true; })
    .catch((err) => {
      dbState = 'error';
      console.error('MongoDB connection failed, retrying in 10s:', err.message);
      if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; connectDB(); }, 10000);
      return false;
    })
    .finally(() => { connecting = null; });
  return connecting;
}
// Actively wait for a live connection (used on cold serverless instances
// where the boot-time connect has not finished yet).
async function ensureDB(timeoutMs = 45000) {
  if (!process.env.MONGO_URI) return false;
  const deadline = Date.now() + timeoutMs;
  while (mongoose.connection.readyState !== 1 && Date.now() < deadline) {
    await connectDB();
    if (mongoose.connection.readyState === 1) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return mongoose.connection.readyState === 1;
}
mongoose.connection.on('connected', () => { dbState = 'connected'; });
mongoose.connection.on('disconnected', () => { if (dbState === 'connected') dbState = 'disconnected'; });
connectDB();

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
const pageParams = (req, defLimit = 24, max = 100) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(req.query.limit) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
};

function signToken(user, extra = {}) {
  return jwt.sign({ id: user._id.toString(), role: user.role, ...extra }, JWT_SECRET, { expiresIn: extra.impersonatedBy ? '2h' : '30d' });
}
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login required' });
  try { req.auth = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) { try { req.auth = jwt.verify(header.slice(7), JWT_SECRET); } catch { /* guest */ } }
  next();
}
const adminOnly = (req, res, next) => (req.auth && req.auth.role === 'admin' && !req.auth.impersonatedBy)
  ? next() : res.status(403).json({ error: 'Admin only' });

const publicUser = (u) => ({ id: u._id, name: u.name, mobile: u.mobile || '', email: u.email || '', role: u.role, addresses: u.addresses || [] });

app.get('/api/health', (req, res) => res.json({ ok: true, db: dbState, service: 'pal-electrical-api', time: new Date().toISOString() }));

// Cold serverless instances: wait for the DB connection before handling API
// requests instead of letting Mongoose buffer-timeout after 10s.
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  ensureDB(30000).then((ok) => (ok ? next() : res.status(503).json({ error: 'Database connecting, please retry' })));
});

// ================= AUTH =================
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name = '', mobile = '', password = '' } = req.body || {};
  if (!/^[6-9]\d{9}$/.test(String(mobile).trim())) throw bad('Enter a valid 10-digit mobile number');
  if (String(password).length < 6) throw bad('Password must be at least 6 characters');
  if (await User.findOne({ mobile: String(mobile).trim() })) throw bad('Mobile number already registered. Please login.');
  const user = await User.create({ name: String(name).trim(), mobile: String(mobile).trim(), passwordHash: await bcrypt.hash(String(password), 10), role: 'customer' });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { mobile = '', password = '' } = req.body || {};
  const user = await User.findOne({ mobile: String(mobile).trim() }).select('+passwordHash');
  if (!user || !user.passwordHash || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong mobile number or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

app.post('/api/auth/google', wrap(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'Google login is not configured yet' });
  const { credential = '' } = req.body || {};
  if (!credential) throw bad('Missing Google credential');
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  const info = await r.json().catch(() => ({}));
  if (!r.ok || info.aud !== process.env.GOOGLE_CLIENT_ID) return res.status(401).json({ error: 'Invalid Google login' });
  let user = await User.findOne({ $or: [{ googleId: info.sub }, { email: info.email }] });
  if (!user) user = await User.create({ name: info.name || '', email: info.email || '', googleId: info.sub, role: 'customer' });
  else if (!user.googleId) { user.googleId = info.sub; await user.save(); }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

app.get('/api/auth/me', auth, wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user), impersonatedBy: req.auth.impersonatedBy || null });
}));

app.put('/api/auth/me', auth, wrap(async (req, res) => {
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
}));

app.post('/api/auth/me/addresses', auth, wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  const { label = 'Home', name = '', mobile = '', address = '', area = '', pincode = '', lat, lng } = req.body || {};
  if (!address.trim()) throw bad('Address is required');
  user.addresses.push({ label, name, mobile, address, area, pincode, lat, lng });
  await user.save();
  res.status(201).json({ user: publicUser(user) });
}));
app.delete('/api/auth/me/addresses/:addressId', auth, wrap(async (req, res) => {
  const user = await User.findById(req.auth.id);
  user.addresses = user.addresses.filter((a) => a._id.toString() !== req.params.addressId);
  await user.save();
  res.json({ user: publicUser(user) });
}));

// ================= CATALOG (public) =================
app.get('/api/categories', wrap(async (req, res) => {
  const cats = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  const roots = cats.filter((c) => !c.parent).map((c) => ({ ...c, subcategories: cats.filter((s) => String(s.parent) === String(c._id)) }));
  res.json({ categories: roots });
}));
app.get('/api/brands', wrap(async (req, res) => {
  const [productBrands, variantBrands] = await Promise.all([
    Product.distinct('brand', { hidden: { $ne: true } }),
    Product.distinct('variants.brand', { hidden: { $ne: true } })
  ]);
  const seen = new Map();
  for (const b of [...productBrands, ...variantBrands]) {
    const name = String(b || '').trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  const brands = [...seen.values()].sort((a, b) => a.localeCompare(b)).map((name) => ({ _id: name, name }));
  res.json({ brands });
}));

app.get('/api/banners', wrap(async (req, res) => {
  const now = new Date();
  const banners = await Banner.find({ active: true, manuallyEnded: false }).sort({ sortOrder: 1, createdAt: -1 }).lean();
  res.json({ banners: banners.filter((b) => (!b.startAt || new Date(b.startAt) <= now) && (!b.endAt || new Date(b.endAt) >= now)) });
}));
app.get('/api/banners/:id', wrap(async (req, res) => {
  const banner = await Banner.findById(req.params.id).lean();
  if (!banner) return res.status(404).json({ error: 'Banner not found' });
  res.json({ banner });
}));

// Fuzzy helpers: subsequence + edit-distance tolerant matching for typo search.
function editDistance(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[m][n];
}
function fuzzyScore(query, text) {
  const q = query.toLowerCase().trim(); const t = (text || '').toLowerCase();
  if (!q) return 1;
  if (t.includes(q)) return 100 - t.indexOf(q);
  let best = 0;
  for (const word of t.split(/[^a-z0-9]+/).filter(Boolean)) {
    for (const qw of q.split(/\s+/)) {
      const d = editDistance(qw, word);
      if (d === 0) best = Math.max(best, 90);
      else if (d === 1 && qw.length >= 4) best = Math.max(best, 70);
      else if (d === 2 && qw.length >= 7) best = Math.max(best, 50);
      else if (word.startsWith(qw) && qw.length >= 3) best = Math.max(best, 60);
    }
  }
  return best;
}

function variantCards(product) {
  return (product.variants || []).map((v) => ({
    cardId: `${product._id}:${v._id}`,
    productId: product._id, slug: product.slug, name: product.name,
    description: product.description, brand: v.brand || product.brand,
    categoryName: product.categoryName, subcategoryName: product.subcategoryName,
    featured: product.featured,
    image: v.image || (product.images && product.images[0]) || '',
    variant: v
  }));
}

app.get('/api/products', wrap(async (req, res) => {
  const { search = '', category = '', subcategory = '', brand = '', sort = 'mixed', minPrice, maxPrice, featured } = req.query;
  const { page, limit } = pageParams(req, 24, 60);
  const filter = { hidden: { $ne: true } };
  if (category) filter.categoryName = new RegExp(`^${String(category).replace(/[-_]/g, ' ')}$`, 'i');
  if (subcategory) filter.subcategoryName = new RegExp(`^${String(subcategory).replace(/[-_]/g, ' ')}$`, 'i');
  if (brand) {
    const re = new RegExp(`^${String(brand).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    filter.$or = [{ brand: re }, { 'variants.brand': re }];
  }
  if (featured === 'true') filter.featured = true;

  let products;
  if (search.trim()) {
    // Text search first, then fuzzy fallback over a bounded candidate set (typo tolerant).
    let textHits = [];
    try { textHits = await Product.find({ ...filter, $text: { $search: search } }).limit(300).lean(); } catch { textHits = []; }
    const pool = textHits.length >= 10 ? textHits : await Product.find(filter).sort({ featured: -1, createdAt: -1 }).limit(1000).lean();
    products = pool
      .map((p) => ({ p, score: fuzzyScore(search, `${p.name} ${p.brand} ${p.categoryName} ${p.subcategoryName} ${p.searchText} ${(p.variants || []).map((v) => `${v.label} ${v.brand || ''} ` + (v.attributes || []).map((a) => a.value).join(' ')).join(' ')}`) }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.p);
  } else {
    products = await Product.find(filter).sort({ featured: -1, createdAt: -1 }).limit(1000).lean();
    if (sort === 'mixed') products.sort((a, b) => (b.featured - a.featured) || (String(a._id) < String(b._id) ? 1 : -1));
  }

  let cards = products.flatMap(variantCards);
  if (minPrice !== undefined && minPrice !== '') cards = cards.filter((c) => c.variant.price >= Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '') cards = cards.filter((c) => c.variant.price <= Number(maxPrice));
  if (sort === 'price-asc') cards.sort((a, b) => a.variant.price - b.variant.price);
  if (sort === 'price-desc') cards.sort((a, b) => b.variant.price - a.variant.price);
  if (sort === 'name') cards.sort((a, b) => a.name.localeCompare(b.name));

  const total = cards.length;
  res.json({ cards: cards.slice((page - 1) * limit, page * limit), total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
}));

app.get('/api/search/suggestions', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ suggestions: [] });
  const products = await Product.find({ hidden: { $ne: true } }).select('name slug brand categoryName subcategoryName searchText variants').limit(1000).lean();
  const seen = new Set(); const out = [];
  const scored = products.map((p) => ({ p, score: fuzzyScore(q, `${p.name} ${p.brand} ${p.categoryName} ${p.subcategoryName} ${p.searchText}`) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  for (const { p } of scored) {
    const label = p.brand ? `${p.name} (${p.brand})` : p.name;
    if (!seen.has(label.toLowerCase())) { seen.add(label.toLowerCase()); out.push({ label, slug: p.slug }); }
    if (out.length >= 8) break;
  }
  res.json({ suggestions: out });
}));

app.get('/api/products/:slug', wrap(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, hidden: { $ne: true } }).lean()
    || (mongoose.isValidObjectId(req.params.slug) ? await Product.findOne({ _id: req.params.slug, hidden: { $ne: true } }).lean() : null);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const related = await Product.find({ hidden: { $ne: true }, categoryName: product.categoryName, _id: { $ne: product._id } })
    .sort({ featured: -1, createdAt: -1 }).limit(8).lean();
  res.json({ product, relatedCards: related.flatMap(variantCards).slice(0, 8) });
}));

// ================= ORDERS =================
function isPriority({ area = '', address = '', pincode = '', lat, lng }) {
  const text = `${area} ${address}`.toLowerCase();
  if (PRIORITY_AREAS.some((a) => text.includes(a))) return true;
  if (PRIORITY_PINCODES.includes(String(pincode).trim())) return true;
  if (lat && lng) {
    const dLat = (Number(lat) - SHOP.lat) * 111; const dLng = (Number(lng) - SHOP.lng) * 102;
    if (Math.sqrt(dLat * dLat + dLng * dLng) <= 9) return true; // ~Andheri + nearby, internal only
  }
  return false;
}

app.post('/api/orders', optionalAuth, wrap(async (req, res) => {
  const { name = '', mobile = '', address = '', area = '', pincode = '', lat, lng, items = [] } = req.body || {};
  if (!name.trim()) throw bad('Name is required');
  if (!/^[6-9]\d{9}$/.test(String(mobile).trim())) throw bad('Enter a valid 10-digit mobile number');
  if (!address.trim()) throw bad('Address is required');
  if (!Array.isArray(items) || items.length === 0) throw bad('Cart is empty');

  const orderItems = []; let total = 0;
  for (const item of items) {
    const product = await Product.findById(item.productId).lean();
    if (!product || product.hidden) throw bad('One product in your cart is no longer available');
    const variant = (product.variants || []).find((v) => String(v._id) === String(item.variantId)) || product.variants[0];
    if (!variant) throw bad('Product variant not available');
    const quantity = Math.max(1, parseInt(item.quantity) || 1); // no maximum quantity
    total += variant.price * quantity;
    orderItems.push({
      productId: product._id, productName: product.name, slug: product.slug,
      variantId: String(variant._id), variantLabel: variant.label, attributes: variant.attributes || [],
      brand: variant.brand || product.brand, image: variant.image || (product.images || [])[0] || '',
      price: variant.price, mrp: variant.mrp ?? null, quantity
    });
  }
  const priority = isPriority({ area, address, pincode, lat, lng }) ? 'priority' : 'request';
  const order = await Order.create({
    orderCode: 'PAL' + Date.now().toString(36).toUpperCase(),
    customer: req.auth ? req.auth.id : null,
    name: name.trim(), mobile: String(mobile).trim(), address: address.trim(),
    area: String(area).trim(), pincode: String(pincode).trim(), lat, lng,
    items: orderItems, total, priority,
    expiresAt: priority === 'request' ? new Date(Date.now() + 15 * 24 * 60 * 60 * 1000) : null
  });
  res.status(201).json({ order });
}));

app.get('/api/orders/my', auth, wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 20);
  const [orders, total] = await Promise.all([
    Order.find({ customer: req.auth.id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments({ customer: req.auth.id })
  ]);
  res.json({ orders, total, page, limit });
}));

// ================= RATINGS =================
app.get('/api/ratings', wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 20);
  const [ratings, total, agg] = await Promise.all([
    Rating.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Rating.countDocuments(),
    Rating.aggregate([{ $group: { _id: null, avg: { $avg: '$stars' }, count: { $sum: 1 } } }])
  ]);
  res.json({ ratings, total, page, limit, average: agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0, count: agg[0] ? agg[0].count : 0 });
}));
app.post('/api/ratings', optionalAuth, wrap(async (req, res) => {
  const { name = 'Customer', stars, comment = '' } = req.body || {};
  if (!stars || stars < 1 || stars > 5) throw bad('Please select stars');
  const rating = await Rating.create({ name: String(name).trim() || 'Customer', stars: Number(stars), comment: String(comment).trim(), customer: req.auth ? req.auth.id : null });
  res.status(201).json({ rating });
}));

// ================= ADMIN =================
const admin = [auth, adminOnly];

async function cleanupRequests() {
  await Order.deleteMany({ priority: 'request', status: 'new', createdAt: { $lt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000) } }).catch(() => {});
}

app.get('/api/admin/dashboard', ...admin, wrap(async (req, res) => {
  await cleanupRequests();
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const [newOrders, pending, requests, todaySales, latestOrders, unack] = await Promise.all([
    Order.countDocuments({ priority: 'priority', status: 'new', createdAt: { $gte: startToday } }),
    Order.countDocuments({ priority: 'priority', status: 'new' }),
    Order.countDocuments({ priority: 'request', status: 'new' }),
    Order.aggregate([{ $match: { status: 'delivered', deliveredAt: { $gte: startToday } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.find({ priority: 'priority' }).sort({ createdAt: -1 }).limit(8).lean(),
    Order.countDocuments({ priority: 'priority', status: 'new', acknowledged: false })
  ]);
  res.json({ newOrders, pending, requests, todaySales: todaySales[0] ? todaySales[0].total : 0, latestOrders, unacknowledged: unack });
}));

// Alert polling: admin client polls this; acknowledge syncs across all devices.
app.get('/api/admin/alerts', ...admin, wrap(async (req, res) => {
  const orders = await Order.find({ priority: 'priority', status: 'new', acknowledged: false }).sort({ createdAt: -1 }).limit(20).lean();
  res.json({ unacknowledged: orders.length, orders });
}));
app.post('/api/admin/orders/:id/acknowledge', ...admin, wrap(async (req, res) => {
  const order = await Order.findByIdAndUpdate(req.params.id, { acknowledged: true, acknowledgedAt: new Date() }, { new: true });
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json({ order });
}));

app.get('/api/admin/orders', ...admin, wrap(async (req, res) => {
  await cleanupRequests();
  const { priority = 'priority', status = '', search = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = {};
  if (priority !== 'all') filter.priority = priority;
  if (status) filter.status = status;
  if (search) filter.$or = [{ name: new RegExp(search, 'i') }, { mobile: new RegExp(search, 'i') }, { orderCode: new RegExp(search, 'i') }];
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter)
  ]);
  const bills = await Bill.find({ order: { $in: orders.map((o) => o._id) } }).select('_id order invoiceNo').lean();
  const billByOrder = Object.fromEntries(bills.map((b) => [String(b.order), b]));
  for (const o of orders) { const b = billByOrder[String(o._id)]; o.billId = b ? b._id : null; o.billInvoiceNo = b ? b.invoiceNo : ''; }
  res.json({ orders, total, page, limit });
}));

app.post('/api/admin/orders/:id/status', ...admin, wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!['delivered', 'cancelled'].includes(status)) throw bad('Status must be delivered or cancelled');
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  order.status = status; order.acknowledged = true;
  if (status === 'delivered') {
    order.deliveredAt = new Date(); order.expiresAt = null;
    // Automatically save price + products for sales records.
    order.salesRecord = { total: order.total, items: order.items, deliveredAt: order.deliveredAt, orderCode: order.orderCode };
  }
  await order.save();
  res.json({ order });
}));
app.delete('/api/admin/orders/:id', ...admin, wrap(async (req, res) => {
  await Order.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

app.get('/api/admin/sales', ...admin, wrap(async (req, res) => {
  const { range = 'all', from = '', to = '' } = req.query;
  const match = { status: 'delivered' };
  const now = new Date();
  if (range === 'day') { const s = new Date(now); s.setHours(0, 0, 0, 0); match.deliveredAt = { $gte: s }; }
  else if (range === 'month') match.deliveredAt = { $gte: new Date(now.getFullYear(), now.getMonth(), 1) };
  else if (range === 'year') match.deliveredAt = { $gte: new Date(now.getFullYear(), 0, 1) };
  else if (range === 'custom' && from && to) match.deliveredAt = { $gte: new Date(from), $lte: new Date(new Date(to).setHours(23, 59, 59, 999)) };
  const [agg, orders] = await Promise.all([
    Order.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }]),
    Order.find(match).sort({ deliveredAt: -1 }).limit(200).lean()
  ]);
  const productTotals = {};
  for (const o of orders) for (const i of o.items || []) {
    const key = `${i.productName} — ${i.variantLabel}`;
    productTotals[key] = productTotals[key] || { name: key, quantity: 0, amount: 0 };
    productTotals[key].quantity += i.quantity; productTotals[key].amount += i.price * i.quantity;
  }
  res.json({ totalSales: agg[0] ? agg[0].total : 0, deliveredCount: agg[0] ? agg[0].count : 0, orders, topProducts: Object.values(productTotals).sort((a, b) => b.amount - a.amount).slice(0, 20) });
}));


// ---- Admin: bills (tax invoices) ----
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function amountInWordsIndian(amount) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
  const three = (n) => `${n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : ''}${n % 100 ? two(n % 100) : ''}`;
  function words(n) {
    if (n === 0) return 'Zero';
    const parts = [];
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  return `${words(rupees)} Rupees${paise ? ` and Paise ${two(paise)}` : ''} Only`;
}
async function nextInvoiceNo() {
  const bills = await Bill.find({ invoiceNo: /^PAL-\d+$/i }).select('invoiceNo').lean();
  const max = bills.reduce((m, b) => Math.max(m, parseInt(String(b.invoiceNo).replace(/\D/g, ''), 10) || 0), 0);
  return `PAL-${String(max + 1).padStart(4, '0')}`;
}
async function normalizeBill(body, excludeId) {
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .filter((i) => i && String(i.particulars || '').trim())
    .map((i) => {
      const qty = Number(i.qty); const rate = Number(i.rate);
      if (Number.isNaN(qty) || qty < 0) throw bad('Item quantity must be 0 or more');
      if (Number.isNaN(rate) || rate < 0) throw bad('Item rate must be 0 or more');
      return { particulars: String(i.particulars).trim(), hsn: String(i.hsn || '').trim(), qty, rate: r2(rate), amount: r2(qty * rate) };
    });
  if (!items.length) throw bad('Add at least one item in the bill');
  const cgstPercent = body.cgstPercent === '' || body.cgstPercent == null ? 0 : Number(body.cgstPercent);
  const sgstPercent = body.sgstPercent === '' || body.sgstPercent == null ? 0 : Number(body.sgstPercent);
  if (Number.isNaN(cgstPercent) || cgstPercent < 0 || Number.isNaN(sgstPercent) || sgstPercent < 0) throw bad('GST percent must be 0 or more');
  let invoiceNo = String(body.invoiceNo || '').trim();
  if (!invoiceNo) invoiceNo = await nextInvoiceNo();
  const dup = await Bill.findOne({ invoiceNo, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).select('_id').lean();
  if (dup) throw Object.assign(new Error(`Invoice No. ${invoiceNo} already exists`), { status: 409 });
  const subtotal = r2(items.reduce((sum, i) => sum + i.amount, 0));
  const cgstAmount = r2(subtotal * cgstPercent / 100);
  const sgstAmount = r2(subtotal * sgstPercent / 100);
  const grandTotal = r2(subtotal + cgstAmount + sgstAmount);
  const date = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(date.getTime())) throw bad('Enter a valid bill date');
  return {
    invoiceNo, date,
    customerName: String(body.customerName || '').trim(),
    customerAddress: String(body.customerAddress || '').trim(),
    customerMobile: String(body.customerMobile || '').trim(),
    partyGstin: String(body.partyGstin || '').trim(),
    partyState: String(body.partyState || 'Maharashtra').trim(),
    partyStateCode: String(body.partyStateCode || '27').trim(),
    items, cgstPercent, sgstPercent, subtotal, cgstAmount, sgstAmount, grandTotal,
    amountInWords: amountInWordsIndian(grandTotal),
    order: body.order && mongoose.isValidObjectId(body.order) ? body.order : null,
    orderCode: String(body.orderCode || '').trim()
  };
}
app.get('/api/admin/bills/next-invoice-no', ...admin, wrap(async (req, res) => {
  res.json({ invoiceNo: await nextInvoiceNo() });
}));
app.get('/api/admin/bills', ...admin, wrap(async (req, res) => {
  const { search = '', order = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = {};
  if (order && mongoose.isValidObjectId(order)) filter.order = order;
  if (search) {
    const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ invoiceNo: rx }, { customerName: rx }, { customerMobile: rx }, { orderCode: rx }];
  }
  const [bills, total] = await Promise.all([
    Bill.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Bill.countDocuments(filter)
  ]);
  res.json({ bills, total, page, limit });
}));
app.get('/api/admin/bills/:id', ...admin, wrap(async (req, res) => {
  const bill = mongoose.isValidObjectId(req.params.id) ? await Bill.findById(req.params.id).lean() : null;
  if (!bill) return res.status(404).json({ error: 'Bill not found' });
  res.json({ bill });
}));
app.post('/api/admin/bills', ...admin, wrap(async (req, res) => {
  const bill = await Bill.create(await normalizeBill(req.body || {}));
  res.status(201).json({ bill });
}));
app.put('/api/admin/bills/:id', ...admin, wrap(async (req, res) => {
  const existing = mongoose.isValidObjectId(req.params.id) ? await Bill.findById(req.params.id) : null;
  if (!existing) return res.status(404).json({ error: 'Bill not found' });
  Object.assign(existing, await normalizeBill(req.body || {}, existing._id));
  await existing.save();
  res.json({ bill: existing });
}));
app.delete('/api/admin/bills/:id', ...admin, wrap(async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Bill.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));
app.get('/api/admin/orders/:id', ...admin, wrap(async (req, res) => {
  const order = mongoose.isValidObjectId(req.params.id) ? await Order.findById(req.params.id).lean() : null;
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const bill = await Bill.findOne({ order: order._id }).select('_id invoiceNo').lean();
  order.billId = bill ? bill._id : null; order.billInvoiceNo = bill ? bill.invoiceNo : '';
  res.json({ order });
}));

// ---- Admin: products ----
function buildSearchText(p) {
  return [p.name, p.brand, p.categoryName, p.subcategoryName, p.description,
    ...(p.variants || []).flatMap((v) => [v.label, v.brand, ...(v.attributes || []).flatMap((a) => [a.key, a.value])])].join(' ');
}
async function uniqueSlug(base, excludeId) {
  let slug = slugify(base); let n = 2;
  while (await Product.findOne({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) slug = `${slugify(base)}-${n++}`;
  return slug;
}
async function normalizeProduct(body, existing) {
  const name = String(body.name || '').trim();
  if (!name) throw bad('Product name is required');
  const variants = (body.variants || []).filter((v) => v && String(v.label || '').trim() !== '' && Number(v.price) >= 0)
    .map((v) => ({
      ...(v._id && mongoose.isValidObjectId(v._id) ? { _id: v._id } : {}),
      label: String(v.label).trim(), brand: String(v.brand || body.brand || '').trim(),
      attributes: (v.attributes || []).filter((a) => a && a.key && a.value).map((a) => ({ key: String(a.key).trim(), value: String(a.value).trim() })),
      price: Number(v.price), mrp: v.mrp === '' || v.mrp == null ? null : Number(v.mrp), image: v.image || ''
    }));
  if (!variants.length) throw bad('Add at least one variant with label and price');
  const category = body.category ? await Category.findById(body.category).lean() : null;
  const subcategory = body.subcategory ? await Category.findById(body.subcategory).lean() : null;
  const data = {
    name, description: String(body.description || ''),
    category: category ? category._id : null, subcategory: subcategory ? subcategory._id : null,
    categoryName: category ? category.name : String(body.categoryName || ''),
    subcategoryName: subcategory ? subcategory.name : String(body.subcategoryName || ''),
    brand: String(body.brand || '').trim(),
    images: (body.images || []).filter(Boolean),
    variants, featured: !!body.featured, hidden: !!body.hidden
  };
  data.slug = existing && existing.name === name ? existing.slug : await uniqueSlug(name, existing && existing._id);
  data.searchText = buildSearchText(data);
  if (data.brand) await Brand.updateOne({ slug: slugify(data.brand) }, { $setOnInsert: { name: data.brand, slug: slugify(data.brand) } }, { upsert: true });
  return data;
}

app.get('/api/admin/products', ...admin, wrap(async (req, res) => {
  const { search = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = search ? { $or: [{ name: new RegExp(search, 'i') }, { brand: new RegExp(search, 'i') }, { searchText: new RegExp(search, 'i') }] } : {};
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter)
  ]);
  res.json({ products, total, page, limit });
}));
app.post('/api/admin/products', ...admin, wrap(async (req, res) => {
  const product = await Product.create(await normalizeProduct(req.body || {}));
  res.status(201).json({ product });
}));
app.put('/api/admin/products/:id', ...admin, wrap(async (req, res) => {
  const existing = await Product.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  Object.assign(existing, await normalizeProduct(req.body || {}, existing));
  await existing.save();
  res.json({ product: existing });
}));
function normalizeVariant(body, fallbackBrand = '') {
  const label = String(body.label || '').trim();
  if (!label) throw bad('Variant name is required');
  if (body.price === '' || body.price == null || Number(body.price) < 0 || Number.isNaN(Number(body.price))) throw bad('Variant price is required');
  return {
    label, brand: String(body.brand || fallbackBrand || '').trim(),
    attributes: (body.attributes || []).filter((a) => a && a.key && a.value)
      .map((a) => ({ key: String(a.key).trim(), value: String(a.value).trim() })),
    price: Number(body.price), mrp: body.mrp === '' || body.mrp == null ? null : Number(body.mrp),
    image: body.image || ''
  };
}
// Attach one item as a new variant of an existing product (admin "Variant of" flow).
app.post('/api/admin/products/:id/variants', ...admin, wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const variant = normalizeVariant(req.body || {}, product.brand);
  product.variants.push(variant);
  for (const img of (req.body.images || []).filter(Boolean)) {
    if (!product.images.includes(img)) product.images.push(img);
  }
  if (variant.brand) await Brand.updateOne({ slug: slugify(variant.brand) }, { $setOnInsert: { name: variant.brand, slug: slugify(variant.brand) } }, { upsert: true });
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  res.status(201).json({ product, variant: product.variants[product.variants.length - 1] });
}));
// Edit one variant (single-item edit form); parent fields updated too, other variants untouched.
app.put('/api/admin/products/:id/variants/:variantId', ...admin, wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const variant = product.variants.id(req.params.variantId);
  if (!variant) return res.status(404).json({ error: 'Variant not found' });
  const parent = req.body.parent || {};
  if (parent.name !== undefined) {
    const name = String(parent.name || '').trim();
    if (!name) throw bad('Product name is required');
    if (name !== product.name) { product.name = name; product.slug = await uniqueSlug(name, product._id); }
  }
  if (parent.description !== undefined) product.description = String(parent.description || '');
  if (parent.category !== undefined || parent.subcategory !== undefined) {
    const category = parent.category ? await Category.findById(parent.category).lean() : null;
    const subcategory = parent.subcategory ? await Category.findById(parent.subcategory).lean() : null;
    product.category = category ? category._id : null;
    product.subcategory = subcategory ? subcategory._id : null;
    product.categoryName = category ? category.name : product.categoryName;
    product.subcategoryName = subcategory ? subcategory.name : '';
  }
  if (Array.isArray(parent.images)) product.images = parent.images.filter(Boolean);
  if (parent.featured !== undefined) product.featured = !!parent.featured;
  if (parent.hidden !== undefined) product.hidden = !!parent.hidden;
  Object.assign(variant, normalizeVariant(req.body || {}, product.brand));
  if (product.variants.length === 1) product.brand = variant.brand;
  if (variant.brand) await Brand.updateOne({ slug: slugify(variant.brand) }, { $setOnInsert: { name: variant.brand, slug: slugify(variant.brand) } }, { upsert: true });
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  res.json({ product, variant });
}));
app.delete('/api/admin/products/:id/variants/:variantId', ...admin, wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (product.variants.length <= 1) throw bad('A product must keep at least one variant. Delete the product instead.');
  const variant = product.variants.id(req.params.variantId);
  if (!variant) return res.status(404).json({ error: 'Variant not found' });
  if (typeof product.variants.pull === 'function') product.variants.pull(variant._id);
  else product.variants.splice(product.variants.indexOf(variant), 1);
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  res.json({ ok: true, product });
}));
app.delete('/api/admin/products/:id', ...admin, wrap(async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));
app.post('/api/admin/products/:id/duplicate', ...admin, wrap(async (req, res) => {
  const src = await Product.findById(req.params.id).lean();
  if (!src) return res.status(404).json({ error: 'Product not found' });
  delete src._id; delete src.createdAt; delete src.updatedAt; delete src.__v;
  src.name = `${src.name} (Copy)`; src.slug = await uniqueSlug(src.name);
  src.variants = (src.variants || []).map(({ _id, ...v }) => v);
  const product = await Product.create(src);
  res.status(201).json({ product });
}));
app.post('/api/admin/products/bulk-price', ...admin, wrap(async (req, res) => {
  const { percent = 0, categoryName = '', brand = '' } = req.body || {};
  const pct = Number(percent);
  if (!pct || pct <= -100) throw bad('Enter a valid percent, e.g. 5 or -5');
  const filter = {};
  if (categoryName) filter.categoryName = categoryName;
  if (brand) filter.brand = brand;
  const products = await Product.find(filter);
  for (const p of products) {
    p.variants.forEach((v) => { v.price = Math.max(0, Math.round(v.price * (1 + pct / 100))); if (v.mrp) v.mrp = Math.max(v.price, Math.round(v.mrp * (1 + pct / 100))); });
    await p.save();
  }
  res.json({ ok: true, updated: products.length });
}));
// Bulk import: client parses the CSV/Excel-template file and posts rows (see templates/products-template.csv).
app.post('/api/admin/products/bulk-import', ...admin, wrap(async (req, res) => {
  const rows = req.body && req.body.rows;
  if (!Array.isArray(rows) || !rows.length) throw bad('No rows to import');
  const grouped = new Map();
  for (const r of rows) {
    const key = `${r.name}|${r.brand || ''}`;
    if (!grouped.has(key)) grouped.set(key, { ...r, variants: [] });
    const attrs = String(r.variantAttributes || '').split(';').map((s) => s.trim()).filter(Boolean).map((pair) => {
      const [k, ...rest] = pair.split('='); return { key: (k || '').trim(), value: rest.join('=').trim() };
    }).filter((a) => a.key && a.value);
    grouped.get(key).variants.push({ label: r.variantLabel || 'Standard', brand: r.brand || '', attributes: attrs, price: Number(r.price), mrp: r.mrp ? Number(r.mrp) : null });
  }
  let created = 0; const errors = [];
  for (const item of grouped.values()) {
    try {
      const cat = item.category ? await Category.findOne({ name: new RegExp(`^${item.category}$`, 'i'), parent: null }).lean() : null;
      const sub = item.subcategory ? await Category.findOne({ name: new RegExp(`^${item.subcategory}$`, 'i') }).lean() : null;
      await Product.create(await normalizeProduct({
        name: item.name, description: item.description || '', category: cat && cat._id, subcategory: sub && sub._id,
        categoryName: item.category || '', subcategoryName: item.subcategory || '', brand: item.brand || '',
        images: String(item.images || '').split('|').map((s) => s.trim()).filter(Boolean),
        featured: String(item.featured || '').toLowerCase() === 'yes', variants: item.variants
      }));
      created++;
    } catch (e) { errors.push(`${item.name}: ${e.message}`); }
  }
  res.json({ ok: true, created, errors });
}));

// ---- Admin: categories / brands / banners (generic CRUD) ----
function crudRoutes(pathName, Model, prepare) {
  app.get(`/api/admin/${pathName}`, ...admin, wrap(async (req, res) => res.json({ items: await Model.find().sort({ sortOrder: 1, name: 1, createdAt: -1 }).lean() })));
  app.post(`/api/admin/${pathName}`, ...admin, wrap(async (req, res) => res.status(201).json({ item: await Model.create(await prepare(req.body || {})) })));
  app.put(`/api/admin/${pathName}/:id`, ...admin, wrap(async (req, res) => {
    const item = await Model.findByIdAndUpdate(req.params.id, await prepare(req.body || {}, req.params.id), { new: true });
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json({ item });
  }));
  app.delete(`/api/admin/${pathName}/:id`, ...admin, wrap(async (req, res) => { await Model.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));
}
crudRoutes('categories', Category, async (b) => {
  if (!String(b.name || '').trim()) throw bad('Category name is required');
  return { name: String(b.name).trim(), slug: slugify(b.name), parent: b.parent || null, image: b.image || '', sortOrder: Number(b.sortOrder) || 0 };
});
crudRoutes('brands', Brand, async (b) => {
  if (!String(b.name || '').trim()) throw bad('Brand name is required');
  return { name: String(b.name).trim(), slug: slugify(b.name) };
});
crudRoutes('banners', Banner, async (b) => {
  if (!String(b.title || '').trim()) throw bad('Banner title is required');
  if (!String(b.mediaUrl || '').trim()) throw bad('Banner image/video URL is required');
  return {
    title: String(b.title).trim(), paragraph: String(b.paragraph || ''), mediaUrl: String(b.mediaUrl).trim(),
    mediaType: b.mediaType === 'video' ? 'video' : 'image',
    startAt: b.startAt || null, endAt: b.endAt || null,
    manuallyEnded: !!b.manuallyEnded, active: b.active !== false, sortOrder: Number(b.sortOrder) || 0
  };
});
app.post('/api/admin/banners/:id/end', ...admin, wrap(async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(req.params.id, { manuallyEnded: true }, { new: true });
  if (!banner) return res.status(404).json({ error: 'Banner not found' });
  res.json({ banner });
}));

// ---- Admin: customers ----
app.get('/api/admin/customers', ...admin, wrap(async (req, res) => {
  const { search = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = { role: 'customer' };
  if (search) filter.$or = [{ name: new RegExp(search, 'i') }, { mobile: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }];
  const [customers, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter)
  ]);
  res.json({ customers: customers.map(publicUser), total, page, limit });
}));
app.put('/api/admin/customers/:id', ...admin, wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  const { name, mobile, email } = req.body || {};
  if (name !== undefined) user.name = String(name).trim();
  if (email !== undefined) user.email = String(email).trim().toLowerCase();
  if (mobile !== undefined) user.mobile = String(mobile).trim();
  await user.save();
  res.json({ customer: publicUser(user) });
}));
app.post('/api/admin/customers/:id/reset-password', ...admin, wrap(async (req, res) => {
  const { password = '' } = req.body || {};
  if (String(password).length < 6) throw bad('Password must be at least 6 characters');
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  user.passwordHash = await bcrypt.hash(String(password), 10);
  await user.save();
  res.json({ ok: true });
}));
app.post('/api/admin/customers/:id/login-as', ...admin, wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  res.json({ token: signToken(user, { impersonatedBy: req.auth.id }), user: publicUser(user) });
}));

// ---- Admin: ratings moderation ----
app.get('/api/admin/ratings', ...admin, wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 30);
  const [ratings, total] = await Promise.all([Rating.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Rating.countDocuments()]);
  res.json({ ratings, total, page, limit });
}));
app.delete('/api/admin/ratings/:id', ...admin, wrap(async (req, res) => {
  await Rating.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

// ---- Admin: image upload ----
// Cloudinary if configured; otherwise the photo is stored in MongoDB itself
// and served from /api/images/:id. (Writing to a local uploads/ folder fails
// on Vercel — its filesystem is read-only: EROFS.)
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // client compresses first (~50-150 KB)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES } });
const uploadSingle = (req, res, next) => upload.single('image')(req, res, (err) => {
  if (err) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? 'Image is too large (max 2 MB). Please use a smaller photo.'
      : 'Could not read the uploaded file. Please try again.';
    return res.status(400).json({ error: msg });
  }
  next();
});
app.post('/api/admin/upload', ...admin, uploadSingle, wrap(async (req, res) => {
  if (!req.file) throw bad('No image file received');
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    try {
      const cloudinary = require('cloudinary').v2;
      cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: 'pal-electrical' }, (err, r) => (err ? reject(err) : resolve(r))).end(req.file.buffer);
      });
      return res.json({ url: result.secure_url });
    } catch (err) {
      console.error('Cloudinary upload failed:', err.message);
      throw Object.assign(new Error('Image upload failed. Please try again.'), { status: 502 });
    }
  }
  try {
    const img = await Image.create({
      data: req.file.buffer,
      contentType: req.file.mimetype || 'image/jpeg',
      filename: req.file.originalname || 'image.jpg',
      size: req.file.size
    });
    // Relative URL: client uploadImage() prefixes it with the API base,
    // so the stored product/banner URL is absolute and works everywhere.
    res.json({ url: `/api/images/${img._id}` });
  } catch (err) {
    console.error('Mongo image save failed:', err.message);
    throw Object.assign(new Error('Image upload failed. Please try again.'), { status: 500 });
  }
}));

// Public: serve an uploaded photo stored in MongoDB.
app.get('/api/images/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Image not found' });
  }
  const img = await Image.findById(req.params.id).lean();
  if (!img || !img.data) return res.status(404).json({ error: 'Image not found' });
  // .lean() returns data as BSON Binary, not a Node Buffer (its .length is a
  // function, which breaks Content-Length) — convert to a real Buffer first.
  const raw = img.data;
  let buf;
  if (Buffer.isBuffer(raw)) buf = raw;
  else if (ArrayBuffer.isView(raw)) buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
  else if (raw.buffer) buf = Buffer.from(raw.buffer).subarray(0, typeof raw.position === 'number' ? raw.position : undefined);
  else buf = Buffer.from(raw);
  if (!buf.length) return res.status(404).json({ error: 'Image not found' });
  res.set({
    'Content-Type': img.contentType || 'image/jpeg',
    'Content-Length': buf.length,
    'Cache-Control': 'public, max-age=31536000, immutable'
  });
  res.send(buf);
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found' }));

if (require.main === module) {
  app.listen(PORT, () => console.log(`Pal Electrical API running on port ${PORT}`));
}
module.exports = app;
