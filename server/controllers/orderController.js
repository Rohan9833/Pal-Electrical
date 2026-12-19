const { Product, Order, Bill } = require('../models');
const { ensureBillForOrder } = require('../utils/orderBill');
const { wrap, bad } = require('../middleware/error');
const { pageParams, isPriority } = require('../utils/helpers');

exports.createOrder = wrap(async (req, res) => {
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
});

exports.myOrders = wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 20);
  const [orders, total] = await Promise.all([
    Order.find({ customer: req.auth.id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments({ customer: req.auth.id })
  ]);
  const bills = await Bill.find({ order: { $in: orders.map((o) => o._id) } }).select('_id order invoiceNo').lean();
  const billByOrder = Object.fromEntries(bills.map((b) => [String(b.order), b]));
  for (const o of orders) {
    const b = billByOrder[String(o._id)];
    o.billInvoiceNo = b ? b.invoiceNo : '';
    o.billAvailable = o.status !== 'cancelled' && !!(o.acknowledged || o.status === 'delivered');
  }
  res.json({ orders, total, page, limit });
});

const billReady = (o) => o && o.status !== 'cancelled' && !!(o.acknowledged || o.status === 'delivered');
const ownsOrder = (req, order, mobile) =>
  (req.auth && (req.auth.role === 'admin' || String(order.customer || '') === String(req.auth.id))) ||
  (!!mobile && String(mobile).trim() === String(order.mobile).trim());

// Guest orders live in localStorage with a stale status, so the account page
// asks the server for the current status of only its own orders
// (orderCode + the mobile used at checkout must both match).
exports.guestOrderStatus = wrap(async (req, res) => {
  const list = Array.isArray(req.body && req.body.orders) ? req.body.orders.slice(0, 20) : [];
  const statuses = [];
  for (const entry of list) {
    const order = entry && entry.orderCode
      ? await Order.findOne({ orderCode: String(entry.orderCode).trim() }).lean() : null;
    if (!order || !ownsOrder(req, order, entry.mobile)) continue;
    const bill = billReady(order)
      ? await Bill.findOne({ order: order._id }).select('invoiceNo').lean() : null;
    statuses.push({
      orderCode: order.orderCode, status: order.status,
      acknowledged: !!order.acknowledged, billAvailable: billReady(order),
      billInvoiceNo: bill ? bill.invoiceNo : ''
    });
  }
  res.json({ statuses });
});

// Customer downloads own bill. Available only after admin acknowledges or
// delivers the order. Logged-in owner, or guest proving orderCode + mobile.
exports.customerBill = wrap(async (req, res) => {
  const { orderCode = '', mobile = '' } = req.body || {};
  const order = orderCode ? await Order.findOne({ orderCode: String(orderCode).trim() }) : null;
  if (!order || !ownsOrder(req, order, mobile)) {
    return res.status(404).json({ error: 'Order not found. Check the order ID and mobile number.' });
  }
  if (order.status === 'cancelled') {
    return res.status(403).json({ error: 'This order was cancelled, so no bill is available.' });
  }
  if (!billReady(order)) {
    return res.status(403).json({ error: 'Bill will be available after the shop acknowledges or delivers your order.' });
  }
  const bill = await ensureBillForOrder(order);
  res.json({ bill, orderCode: order.orderCode, status: order.status });
});
