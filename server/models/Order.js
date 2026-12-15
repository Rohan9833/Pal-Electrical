const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productName: String, slug: String, variantId: String, variantLabel: String,
  attributes: [{ key: String, value: String, _id: false }],
  brand: String, image: String,
  price: { type: Number, required: true }, mrp: { type: Number, default: null },
  quantity: { type: Number, required: true, min: 1 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderCode: { type: String, unique: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, required: true, trim: true, index: true },
  address: { type: String, required: true, trim: true },
  area: { type: String, default: '', trim: true },
  pincode: { type: String, default: '', trim: true },
  lat: Number, lng: Number,
  items: [orderItemSchema],
  total: { type: Number, required: true, min: 0 },
  // priority = Andheri + nearby (alert). request = outside area, silent low priority.
  priority: { type: String, enum: ['priority', 'request'], default: 'priority', index: true },
  status: { type: String, enum: ['new', 'delivered', 'cancelled'], default: 'new', index: true },
  acknowledged: { type: Boolean, default: false, index: true },
  acknowledgedAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  // Sales snapshot saved automatically on Delivered (price + products).
  salesRecord: { type: mongoose.Schema.Types.Mixed, default: null },
  expiresAt: { type: Date, default: null } // requests: createdAt + 15 days
}, { timestamps: true });

orderSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Order', orderSchema);
