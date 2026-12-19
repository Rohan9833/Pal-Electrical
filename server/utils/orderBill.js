const { Bill } = require('../models');
const { r2, amountInWordsIndian } = require('./helpers');

async function nextInvoiceNo() {
  const bills = await Bill.find({ invoiceNo: /^PAL-\d+$/i }).select('invoiceNo').lean();
  const max = bills.reduce((m, b) => Math.max(m, parseInt(String(b.invoiceNo).replace(/\D/g, ''), 10) || 0), 0);
  return `PAL-${String(max + 1).padStart(4, '0')}`;
}

function billDataForOrder(order, invoiceNo) {
  const items = (order.items || []).map((i) => ({
    particulars: [i.productName, i.variantLabel, i.brand].filter(Boolean).join(' - '),
    hsn: '',
    qty: i.quantity,
    rate: r2(i.price),
    amount: r2(i.quantity * i.price)
  }));
  const subtotal = r2(items.reduce((sum, i) => sum + i.amount, 0));
  return {
    invoiceNo,
    date: new Date(),
    customerName: order.name || '',
    customerAddress: [order.address, order.area, order.pincode].filter(Boolean).join(', '),
    customerMobile: order.mobile || '',
    partyGstin: '',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    items,
    cgstPercent: 0,
    sgstPercent: 0,
    subtotal,
    cgstAmount: 0,
    sgstAmount: 0,
    grandTotal: subtotal,
    amountInWords: amountInWordsIndian(subtotal),
    order: order._id,
    orderCode: order.orderCode || ''
  };
}

// Create the customer's tax invoice the first time admin acknowledges or
// delivers the order. If admin already created/edited a bill for this order,
// that bill is kept as-is and simply becomes downloadable.
async function ensureBillForOrder(order) {
  if (!order || order.status === 'cancelled') return null;
  const existing = await Bill.findOne({ order: order._id });
  if (existing) return existing;
  let lastError;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Bill.create(billDataForOrder(order, await nextInvoiceNo()));
    } catch (err) {
      lastError = err;
      // Another request may have created this order's bill, or taken the
      // next invoice number. Re-check / retry with a fresh number.
      const raced = await Bill.findOne({ order: order._id });
      if (raced) return raced;
      if (!err || err.code !== 11000) throw err;
    }
  }
  throw lastError;
}

module.exports = { nextInvoiceNo, ensureBillForOrder };
