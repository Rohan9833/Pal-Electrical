import React from 'react';

export const noAuto = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false };
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const today = () => new Date().toISOString().slice(0, 10);
export const emptyRow = () => ({ particulars: '', hsn: '', qty: 1, rate: '' });

// Indian-system amount in words (mirrors server, for live preview)
export function amountInWordsIndian(amount) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
  const three = (n) => `${n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : ''}${n % 100 ? two(n % 100) : ''}`;
  function words(n) {
    if (n === 0) return 'Zero';
    const parts = [];
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  const rupees = Math.floor(amount || 0);
  const paise = Math.round(((amount || 0) - rupees) * 100);
  return `${words(rupees)} Rupees${paise ? ` and Paise ${two(paise)}` : ''} Only`;
}

export function totalsOf(form) {
  const items = form.items.filter((i) => String(i.particulars || '').trim())
    .map((i) => ({ ...i, qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, amount: r2((Number(i.qty) || 0) * (Number(i.rate) || 0)) }));
  const subtotal = r2(items.reduce((s, i) => s + i.amount, 0));
  const cgstAmount = r2(subtotal * (Number(form.cgstPercent) || 0) / 100);
  const sgstAmount = r2(subtotal * (Number(form.sgstPercent) || 0) / 100);
  const grandTotal = r2(subtotal + cgstAmount + sgstAmount);
  return { items, subtotal, cgstAmount, sgstAmount, grandTotal, amountInWords: amountInWordsIndian(grandTotal) };
}
