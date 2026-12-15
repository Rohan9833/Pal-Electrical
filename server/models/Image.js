const mongoose = require('mongoose');

// Uploaded photos stored in MongoDB itself (Vercel filesystem is read-only,
// and no third-party image host is connected). Client compresses before
// upload, so each image is typically 50-150 KB.

const imageSchema = new mongoose.Schema({
  data: { type: Buffer, required: true },
  contentType: { type: String, default: 'image/jpeg' },
  filename: { type: String, default: '' },
  size: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Image', imageSchema);
