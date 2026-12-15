const { Product, Order } = require('../models');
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
  res.json({ orders, total, page, limit });
});
