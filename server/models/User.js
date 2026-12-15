const mongoose = require('mongoose');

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

module.exports = mongoose.model('User', userSchema);
