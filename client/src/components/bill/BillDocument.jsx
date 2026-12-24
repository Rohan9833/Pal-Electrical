import React from 'react';
import { r2 } from './billUtils';

// ---- HTML replica of Rohan's tax invoice template ----
function splitAmount(amount) {
  const total = r2(amount);
  const rs = Math.floor(total);
  const p = Math.round((total - rs) * 100);
  return { rs: rs.toLocaleString('en-IN'), p: String(p).padStart(2, '0') };
}
function fmtNum(n) {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function BillDocument({ bill }) {
  const items = bill.items || [];
  const blankRows = Math.max(0, 15 - items.length);
  const total = splitAmount(bill.subtotal);
  const cgst = splitAmount(bill.cgstAmount);
  const sgst = splitAmount(bill.sgstAmount);
  const grand = splitAmount(bill.grandTotal);
  const dateText = bill.date ? new Date(bill.date).toLocaleDateString('en-GB') : '';
  return (
    <div className="bill-doc notranslate" translate="no">
      <div className="bill-head">
        <div className="bill-head-top">
          <span className="bill-tax">TAX INVOICE</span>
          <span className="bill-mob">Mob. : 8104457588 / 9833247309</span>
        </div>
        <div className="bill-shop">PAL ELECTRIC PLUMBING &amp; HARDWARE</div>
        <p className="bill-services">All Types of Electrical, Plumbing &amp; Hardware Materials, Electrical Work &amp; Wiring, Motor Rewinding,<br />
          Water Pump, Oven, AC, Refrigerators, Washing Machine Repairing &amp; Service Maintenance.</p>
      </div>
      <p className="bill-address">Shop No. 1, Baul Pal's Chawl, Opp. Model Town, Mahakali Caves Road, Andheri (East), Mumbai - 400 093.</p>
      <div className="bill-box">
        <div className="bill-line bill-state"><span>STATE : MAHARASHTRA</span><span>STATE CODE : 27</span></div>
        <div className="bill-line">
          <span className="bill-grow">Name : <span className="bill-fill">{bill.customerName}</span></span>
          <span>Invoice No. <span className="bill-fill bill-fill-sm">{bill.invoiceNo}</span></span>
          <span>Date <span className="bill-fill bill-fill-sm">{dateText}</span></span>
        </div>
        <div className="bill-line bill-addr-line"><span className="bill-fill bill-fill-wide">{bill.customerAddress}</span></div>
        <div className="bill-line">
          <span className="bill-grow">Party's GSTIN No.: <span className="bill-fill">{bill.partyGstin}</span></span>
          <span>State <span className="bill-fill bill-fill-sm">{bill.partyState}</span></span>
          <span>State Code <span className="bill-fill bill-fill-xs">{bill.partyStateCode}</span></span>
        </div>
        <table className="bill-table">
          <colgroup><col className="bc-sr" /><col className="bc-part" /><col className="bc-hsn" /><col className="bc-qty" /><col className="bc-rate" /><col className="bc-rs" /><col className="bc-p" /></colgroup>
          <thead>
            <tr><th>Sr.<br />No.</th><th>PARTICULARS</th><th>HSN</th><th>QTY.</th><th>RATE</th><th colSpan="2">AMOUNT<br /><span className="bill-amt-sub"><span>Rs.</span><span>P.</span></span></th></tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const amt = splitAmount(item.amount);
              return (
                <tr key={idx}>
                  <td className="bill-center">{idx + 1}</td>
                  <td className="bill-particulars">{item.particulars}</td>
                  <td className="bill-center">{item.hsn}</td>
                  <td className="bill-center">{fmtNum(item.qty)}</td>
                  <td className="bill-right">{fmtNum(item.rate)}</td>
                  <td className="bill-right">{amt.rs}</td>
                  <td className="bill-center">{amt.p}</td>
                </tr>
              );
            })}
            {Array.from({ length: blankRows }).map((_, idx) => (
              <tr key={`blank-${idx}`} className="bill-blank"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
            ))}
          </tbody>
        </table>
        <table className="bill-table bill-totals-table">
          <colgroup><col className="bc-sr" /><col className="bc-part" /><col className="bc-hsn" /><col className="bc-qty" /><col className="bc-rate" /><col className="bc-rs" /><col className="bc-p" /></colgroup>
          <tbody>
            <tr>
              <td colSpan="3" rowSpan="4" className="bill-rupees">RUPEES <span className="bill-fill bill-fill-wide">{bill.amountInWords}</span></td>
              <td colSpan="2" className="bill-total-label">TOTAL</td><td className="bill-right">{total.rs}</td><td className="bill-center">{total.p}</td>
            </tr>
            <tr><td colSpan="2" className="bill-total-label">CGST&nbsp;&nbsp;{fmtNum(bill.cgstPercent)} %</td><td className="bill-right">{cgst.rs}</td><td className="bill-center">{cgst.p}</td></tr>
            <tr><td colSpan="2" className="bill-total-label">SGST&nbsp;&nbsp;{fmtNum(bill.sgstPercent)} %</td><td className="bill-right">{sgst.rs}</td><td className="bill-center">{sgst.p}</td></tr>
            <tr><td colSpan="2" className="bill-total-label">GRAND TOTAL</td><td className="bill-right"><strong>{grand.rs}</strong></td><td className="bill-center"><strong>{grand.p}</strong></td></tr>
          </tbody>
        </table>
        <div className="bill-footer">
          <div className="bill-bank">
            Bank Name : INDIAN BANK<br />
            A/C. No. : 7396046432<br />
            Bank Branch : Mahakali Caves Road<br />
            IFSC Code : IDIB000M198<br />
            GSTIN No. : 27EYCPP1608D1ZN
          </div>
          <div className="bill-sign">For PAL ELECTRIC PLUMBING &amp; HARDWARE</div>
        </div>
      </div>
    </div>
  );
}
