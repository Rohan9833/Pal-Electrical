const mongoose = require('mongoose');

const slugify = (s = '') => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';

const addressSchema = new mongoose.Schema({
  label: { type: String, default: 'Home' },
  name: String, mobile: String, address: String, area: String, pincode: String,
  lat: Number, lng: Number
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, trim: true, default: '' },
  mobile: { type: String, trim: true, index: true },
  email: { type: String, trim: true, lowercase: true, index: true },
  googleId: { type: String, index: true },
  passwordHash: { type: String, select: false },
  role: { type: String, enum: ['admin', 'customer'], default: 'customer', index: true },
  addresses: [addressSchema]
}, { timestamps: true });

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  image: { type: String, default: '' },
  sortOrder: { type: Number, default: 0 }
}, { timestamps: true });

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  slug: { type: String, required: true, unique: true, index: true }
}, { timestamps: true });

const variantSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  brand: { type: String, default: '', trim: true }, // free text per variant, falls back to product brand
  // Dynamic admin-defined attributes, e.g. [{key:'Watt',value:'9W'},{key:'Brand',value:'Philips'}]
  attributes: [{ key: { type: String, trim: true }, value: { type: String, trim: true }, _id: false }],
  price: { type: Number, required: true, min: 0 },
  mrp: { type: Number, default: null, min: 0 }, // optional dummy/MRP price, struck-through
  image: { type: String, default: '' }
}, { _id: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, index: true },
  slug: { type: String, required: true, unique: true, index: true },
  description: { type: String, default: '' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true },
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true },
  categoryName: { type: String, default: '', index: true },
  subcategoryName: { type: String, default: '', index: true },
  brand: { type: String, default: '', trim: true, index: true },
  images: [{ type: String }],
  variants: [variantSchema],
  featured: { type: Boolean, default: false, index: true },
  hidden: { type: Boolean, default: false, index: true },
  searchText: { type: String, default: '' }
}, { timestamps: true });
productSchema.index({ name: 'text', description: 'text', brand: 'text', categoryName: 'text', subcategoryName: 'text', searchText: 'text' });

const bannerSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  paragraph: { type: String, default: '' },
  mediaUrl: { type: String, required: true },
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  startAt: { type: Date, default: null },
  endAt: { type: Date, default: null },
  manuallyEnded: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 }
}, { timestamps: true });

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

const ratingSchema = new mongoose.Schema({
  name: { type: String, default: 'Customer', trim: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '', trim: true, maxlength: 1000 },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

const billItemSchema = new mongoose.Schema({
  particulars: { type: String, required: true, trim: true },
  hsn: { type: String, default: '', trim: true },
  qty: { type: Number, required: true, min: 0 },
  rate: { type: Number, required: true, min: 0 },
  amount: { type: Number, required: true, min: 0 }
}, { _id: false });

const billSchema = new mongoose.Schema({
  invoiceNo: { type: String, required: true, unique: true, trim: true, index: true },
  date: { type: Date, default: Date.now },
  customerName: { type: String, default: '', trim: true, index: true },
  customerAddress: { type: String, default: '', trim: true },
  customerMobile: { type: String, default: '', trim: true, index: true },
  partyGstin: { type: String, default: '', trim: true },
  partyState: { type: String, default: 'Maharashtra', trim: true },
  partyStateCode: { type: String, default: '27', trim: true },
  items: [billItemSchema],
  cgstPercent: { type: Number, default: 0, min: 0 },
  sgstPercent: { type: Number, default: 0, min: 0 },
  subtotal: { type: Number, default: 0 },
  cgstAmount: { type: Number, default: 0 },
  sgstAmount: { type: Number, default: 0 },
  grandTotal: { type: Number, default: 0 },
  amountInWords: { type: String, default: '' },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
  orderCode: { type: String, default: '', trim: true }
}, { timestamps: true });

// Uploaded photos stored in MongoDB itself (Vercel filesystem is read-only,
// and no third-party image host is connected). Client compresses before
// upload, so each image is typically 50-150 KB.
const imageSchema = new mongoose.Schema({
  data: { type: Buffer, required: true },
  contentType: { type: String, default: 'image/jpeg' },
  filename: { type: String, default: '' },
  size: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = {
  slugify,
  Image: mongoose.model('Image', imageSchema),
  User: mongoose.model('User', userSchema),
  Category: mongoose.model('Category', categorySchema),
  Brand: mongoose.model('Brand', brandSchema),
  Product: mongoose.model('Product', productSchema),
  Banner: mongoose.model('Banner', bannerSchema),
  Order: mongoose.model('Order', orderSchema),
  Rating: mongoose.model('Rating', ratingSchema),
  Bill: mongoose.model('Bill', billSchema)
};
