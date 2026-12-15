const mongoose = require('mongoose');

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

module.exports = mongoose.model('Bill', billSchema);
