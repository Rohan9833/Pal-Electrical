const mongoose = require('mongoose');

// Named image library: admin uploads photos once with a name (e.g.
// "philips-bulb-9w"), then types that name in the product photo link
// field instead of pasting a URL. The file itself lives in Cloudinary
// (or MongoDB fallback); this record only maps name -> url.
const mediaImageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  nameLower: { type: String, required: true, unique: true, index: true },
  url: { type: String, required: true, trim: true },
  storage: { type: String, default: '' } // 'cloudinary' | 'mongodb' | ''
}, { timestamps: true });

module.exports = mongoose.model('MediaImage', mediaImageSchema);
