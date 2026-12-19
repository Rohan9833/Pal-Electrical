const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Order, Bill } = require('../models');
const { signToken } = require('../middleware/auth');
const { wrap, bad } = require('../middleware/error');
const { pageParams, publicUser } = require('../utils/helpers');
const { ensureBillForOrder } = require('../utils/orderBill');

async function cleanupRequests() {
  await Order.deleteMany({ priority: 'request', status: 'new', createdAt: { $lt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000) } }).catch(() => {});
}

exports.dashboard = wrap(async (req, res) => {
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
});

exports.alerts = wrap(async (req, res) => {
  const orders = await Order.find({ priority: 'priority', status: 'new', acknowledged: false }).sort({ createdAt: -1 }).limit(20).lean();
  res.json({ unacknowledged: orders.length, orders });
});

exports.acknowledgeOrder = wrap(async (req, res) => {
  const order = await Order.findByIdAndUpdate(req.params.id, { acknowledged: true, acknowledgedAt: new Date() }, { new: true });
  if (!order) return res.status(404).json({ error: 'Order not found' });
  // Bill becomes downloadable for the customer from this moment.
  const bill = await ensureBillForOrder(order).catch(() => null);
  const out = order.toObject();
  out.billId = bill ? bill._id : null; out.billInvoiceNo = bill ? bill.invoiceNo : '';
  res.json({ order: out });
});

exports.listOrders = wrap(async (req, res) => {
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
});

exports.updateOrderStatus = wrap(async (req, res) => {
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
  // Delivered also makes the bill downloadable (if acknowledge did not already).
  const bill = status === 'delivered' ? await ensureBillForOrder(order).catch(() => null) : null;
  const out = order.toObject();
  out.billId = bill ? bill._id : null; out.billInvoiceNo = bill ? bill.invoiceNo : '';
  res.json({ order: out });
});

exports.deleteOrder = wrap(async (req, res) => {
  await Order.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

exports.salesReport = wrap(async (req, res) => {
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
});

exports.getOrder = wrap(async (req, res) => {
  const order = mongoose.isValidObjectId(req.params.id) ? await Order.findById(req.params.id).lean() : null;
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const bill = await Bill.findOne({ order: order._id }).select('_id invoiceNo').lean();
  order.billId = bill ? bill._id : null; order.billInvoiceNo = bill ? bill.invoiceNo : '';
  res.json({ order });
});

exports.listCustomers = wrap(async (req, res) => {
  const { search = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = { role: 'customer' };
  if (search) filter.$or = [{ name: new RegExp(search, 'i') }, { mobile: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }];
  const [customers, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter)
  ]);
  res.json({ customers: customers.map(publicUser), total, page, limit });
});

exports.updateCustomer = wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  const { name, mobile, email } = req.body || {};
  if (name !== undefined) user.name = String(name).trim();
  if (email !== undefined) user.email = String(email).trim().toLowerCase();
  if (mobile !== undefined) user.mobile = String(mobile).trim();
  await user.save();
  res.json({ customer: publicUser(user) });
});

exports.resetCustomerPassword = wrap(async (req, res) => {
  const { password = '' } = req.body || {};
  if (String(password).length < 6) throw bad('Password must be at least 6 characters');
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  user.passwordHash = await bcrypt.hash(String(password), 10);
  await user.save();
  res.json({ ok: true });
});

exports.loginAsCustomer = wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'customer') return res.status(404).json({ error: 'Customer not found' });
  res.json({ token: signToken(user, { impersonatedBy: req.auth.id }), user: publicUser(user) });
});
