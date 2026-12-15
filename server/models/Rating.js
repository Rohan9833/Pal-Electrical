const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
  name: { type: String, default: 'Customer', trim: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '', trim: true, maxlength: 1000 },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

module.exports = mongoose.model('Rating', ratingSchema);
