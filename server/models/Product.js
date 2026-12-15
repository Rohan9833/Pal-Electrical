const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  brand: { type: String, default: '', trim: true }, // free text per variant, falls back to product brand
  // Dynamic admin-defined attributes, e.g. [{key:'Watt',value:'9W'},{key:'Brand',value:'Philips'}]
  attributes: [{ key: { type: String, trim: true }, value: { type: String, trim: true }, _id: false }],
  price: { type: Number, required: true, min: 0 },
  mrp: { type: Number, default: null, min: 0 }, // optional dummy/MRP price, struck-through
  image: { type: String, default: '' },
  // Variant can differ fully from the product (Admin > Variants tab).
  description: { type: String, default: '' },
  images: [{ type: String }],
  featured: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false }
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

module.exports = mongoose.model('Product', productSchema);
