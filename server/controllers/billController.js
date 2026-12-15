const mongoose = require('mongoose');
const { Bill } = require('../models');
const { wrap, bad } = require('../middleware/error');
const { pageParams, r2, amountInWordsIndian } = require('../utils/helpers');

// ---- Admin: bills (tax invoices) ----

async function nextInvoiceNo() {
  const bills = await Bill.find({ invoiceNo: /^PAL-\d+$/i }).select('invoiceNo').lean();
  const max = bills.reduce((m, b) => Math.max(m, parseInt(String(b.invoiceNo).replace(/\D/g, ''), 10) || 0), 0);
  return `PAL-${String(max + 1).padStart(4, '0')}`;
}

async function normalizeBill(body, excludeId) {
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .filter((i) => i && String(i.particulars || '').trim())
    .map((i) => {
      const qty = Number(i.qty); const rate = Number(i.rate);
      if (Number.isNaN(qty) || qty < 0) throw bad('Item quantity must be 0 or more');
      if (Number.isNaN(rate) || rate < 0) throw bad('Item rate must be 0 or more');
      return { particulars: String(i.particulars).trim(), hsn: String(i.hsn || '').trim(), qty, rate: r2(rate), amount: r2(qty * rate) };
    });
  if (!items.length) throw bad('Add at least one item in the bill');
  const cgstPercent = body.cgstPercent === '' || body.cgstPercent == null ? 0 : Number(body.cgstPercent);
  const sgstPercent = body.sgstPercent === '' || body.sgstPercent == null ? 0 : Number(body.sgstPercent);
  if (Number.isNaN(cgstPercent) || cgstPercent < 0 || Number.isNaN(sgstPercent) || sgstPercent < 0) throw bad('GST percent must be 0 or more');
  let invoiceNo = String(body.invoiceNo || '').trim();
  if (!invoiceNo) invoiceNo = await nextInvoiceNo();
  const dup = await Bill.findOne({ invoiceNo, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).select('_id').lean();
  if (dup) throw Object.assign(new Error(`Invoice No. ${invoiceNo} already exists`), { status: 409 });
  const subtotal = r2(items.reduce((sum, i) => sum + i.amount, 0));
  const cgstAmount = r2(subtotal * cgstPercent / 100);
  const sgstAmount = r2(subtotal * sgstPercent / 100);
  const grandTotal = r2(subtotal + cgstAmount + sgstAmount);
  const date = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(date.getTime())) throw bad('Enter a valid bill date');
  return {
    invoiceNo, date,
    customerName: String(body.customerName || '').trim(),
    customerAddress: String(body.customerAddress || '').trim(),
    customerMobile: String(body.customerMobile || '').trim(),
    partyGstin: String(body.partyGstin || '').trim(),
    partyState: String(body.partyState || 'Maharashtra').trim(),
    partyStateCode: String(body.partyStateCode || '27').trim(),
    items, cgstPercent, sgstPercent, subtotal, cgstAmount, sgstAmount, grandTotal,
    amountInWords: amountInWordsIndian(grandTotal),
    order: body.order && mongoose.isValidObjectId(body.order) ? body.order : null,
    orderCode: String(body.orderCode || '').trim()
  };
}

exports.nextInvoiceNumber = wrap(async (req, res) => {
  res.json({ invoiceNo: await nextInvoiceNo() });
});

exports.listBills = wrap(async (req, res) => {
  const { search = '', order = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const filter = {};
  if (order && mongoose.isValidObjectId(order)) filter.order = order;
  if (search) {
    const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ invoiceNo: rx }, { customerName: rx }, { customerMobile: rx }, { orderCode: rx }];
  }
  const [bills, total] = await Promise.all([
    Bill.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Bill.countDocuments(filter)
  ]);
  res.json({ bills, total, page, limit });
});

exports.getBill = wrap(async (req, res) => {
  const bill = mongoose.isValidObjectId(req.params.id) ? await Bill.findById(req.params.id).lean() : null;
  if (!bill) return res.status(404).json({ error: 'Bill not found' });
  res.json({ bill });
});

exports.createBill = wrap(async (req, res) => {
  const bill = await Bill.create(await normalizeBill(req.body || {}));
  res.status(201).json({ bill });
});

exports.updateBill = wrap(async (req, res) => {
  const existing = mongoose.isValidObjectId(req.params.id) ? await Bill.findById(req.params.id) : null;
  if (!existing) return res.status(404).json({ error: 'Bill not found' });
  Object.assign(existing, await normalizeBill(req.body || {}, existing._id));
  await existing.save();
  res.json({ bill: existing });
});

exports.deleteBill = wrap(async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Bill.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
