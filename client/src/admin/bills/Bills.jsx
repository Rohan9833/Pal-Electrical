import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BillDocument } from '../../components/bill/BillDocument';
import { noAuto, r2, today, emptyRow, totalsOf } from '../../components/bill/billUtils';
import { useStore } from '../../context/StoreContext';
import { api, inr } from '../../services/api';

export default function Bills() {
  const { showToast } = useStore();
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState('list'); // list | form | view
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [bill, setBill] = useState(null); // viewing
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState([]);
  const pickerTimer = useRef(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams({ limit: 50, ...(search ? { search } : {}) });
    api(`/api/admin/bills?${qs}`).then((d) => setBills(d.bills)).catch((e) => setError(e.message));
  }, [search]);
  useEffect(() => { if (mode === 'list') load(); }, [mode, load]);

  const blankForm = useCallback(async (prefill = {}) => {
    let invoiceNo = '';
    try { invoiceNo = (await api('/api/admin/bills/next-invoice-no')).invoiceNo; } catch { /* server will assign */ }
    setEditingId(null);
    setForm({
      invoiceNo, date: today(), customerName: '', customerAddress: '', customerMobile: '',
      partyGstin: '', partyState: 'Maharashtra', partyStateCode: '27',
      cgstPercent: 0, sgstPercent: 0, items: [emptyRow()], order: null, orderCode: '', ...prefill
    });
    setMode('form'); setError('');
  }, []);

  // Deep links: /admin/bills?order=<id> (create/view from order), ?bill=<id> (view)
  useEffect(() => {
    const orderId = params.get('order');
    const billId = params.get('bill');
    if (billId) {
      api(`/api/admin/bills/${billId}`).then((d) => { setBill(d.bill); setMode('view'); }).catch((e) => setError(e.message));
    } else if (orderId) {
      (async () => {
        try {
          const existing = await api(`/api/admin/bills?order=${orderId}`);
          if (existing.bills.length) { setBill(existing.bills[0]); setMode('view'); return; }
          const { order } = await api(`/api/admin/orders/${orderId}`);
          await blankForm({
            customerName: order.name || '',
            customerAddress: [order.address, order.area, order.pincode].filter(Boolean).join(', '),
            customerMobile: order.mobile || '',
            order: order._id, orderCode: order.orderCode || '',
            items: (order.items || []).map((i) => ({
              particulars: [i.productName, i.variantLabel, i.brand].filter(Boolean).join(' - '),
              hsn: '', qty: i.quantity, rate: i.price
            }))
          });
        } catch (e) { setError(e.message); }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function backToList() { setParams({}); setMode('list'); setBill(null); setForm(null); }
  function viewBill(b) { setBill(b); setMode('view'); setError(''); }
  function editBill(b) {
    setEditingId(b._id);
    setForm({
      invoiceNo: b.invoiceNo, date: String(b.date || '').slice(0, 10) || today(),
      customerName: b.customerName || '', customerAddress: b.customerAddress || '', customerMobile: b.customerMobile || '',
      partyGstin: b.partyGstin || '', partyState: b.partyState || 'Maharashtra', partyStateCode: b.partyStateCode || '27',
      cgstPercent: b.cgstPercent || 0, sgstPercent: b.sgstPercent || 0,
      items: (b.items || []).map((i) => ({ particulars: i.particulars, hsn: i.hsn || '', qty: i.qty, rate: i.rate })),
      order: b.order || null, orderCode: b.orderCode || ''
    });
    setMode('form'); setError('');
  }
  async function deleteBill(b) {
    if (!window.confirm(`Delete bill ${b.invoiceNo}?`)) return;
    try { await api(`/api/admin/bills/${b._id}`, { method: 'DELETE' }); showToast('Bill deleted'); load(); }
    catch (e) { alert(e.message); }
  }
  async function save(e) {
    e.preventDefault();
    const t = totalsOf(form);
    if (!t.items.length) { setError('Add at least one item in the bill'); return; }
    setSaving(true); setError('');
    try {
      const payload = { ...form, items: t.items };
      const d = editingId
        ? await api(`/api/admin/bills/${editingId}`, { method: 'PUT', body: payload })
        : await api('/api/admin/bills', { method: 'POST', body: payload });
      showToast(`Bill ${d.bill.invoiceNo} saved`);
      setParams({}); viewBill(d.bill);
    } catch (err) { setError(err.message); }
    setSaving(false);
  }
  function setField(key, value) { setForm((f) => ({ ...f, [key]: value })); }
  function setItem(idx, key, value) {
    setForm((f) => ({ ...f, items: f.items.map((i, n) => (n === idx ? { ...i, [key]: value } : i)) }));
  }
  function searchProducts(value) {
    setProductQuery(value);
    clearTimeout(pickerTimer.current);
    if (value.trim().length < 2) { setProductResults([]); return; }
    pickerTimer.current = setTimeout(async () => {
      try {
        const d = await api(`/api/admin/products?limit=8&search=${encodeURIComponent(value.trim())}`);
        const rows = [];
        for (const p of d.products) for (const v of p.variants || []) {
          rows.push({ label: [p.name, v.label, v.brand || p.brand].filter(Boolean).join(' - '), rate: v.price });
        }
        setProductResults(rows.slice(0, 10));
      } catch { setProductResults([]); }
    }, 300);
  }
  function addProductRow(row) {
    setForm((f) => {
      const items = f.items.filter((i) => String(i.particulars || '').trim());
      return { ...f, items: [...items, { particulars: row.label, hsn: '', qty: 1, rate: row.rate }] };
    });
    setProductQuery(''); setProductResults([]);
  }

  if (mode === 'view' && bill) {
    return (
      <section>
        <div className="toolbar no-print">
          <button className="btn btn-outline btn-sm" onClick={backToList}>← All Bills</button>
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}>🖨 Print / Save as PDF</button>
          <button className="btn btn-outline btn-sm" onClick={() => editBill(bill)}>Edit</button>
          <span className="muted">Invoice <strong className="notranslate" translate="no">{bill.invoiceNo}</strong>{bill.orderCode ? ` · Order ${bill.orderCode}` : ''}</span>
        </div>
        <div className="bill-scroll"><BillDocument bill={bill} /></div>
      </section>
    );
  }

  if (mode === 'form' && form) {
    const t = totalsOf(form);
    return (
      <section>
        <h2 className="section-title">{editingId ? `Edit Bill ${form.invoiceNo}` : form.orderCode ? `Create Bill for Order ${form.orderCode}` : 'Create Bill'}</h2>
        {error && <p className="alert alert-error">{error}</p>}
        <form className="admin-form form" onSubmit={save} autoComplete="off">
          <div className="form-grid">
            <label>Invoice No.<input value={form.invoiceNo} onChange={(e) => setField('invoiceNo', e.target.value)} placeholder="PAL-0001" {...noAuto} /></label>
            <label>Date<input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} {...noAuto} /></label>
            <label>Customer Name<input value={form.customerName} onChange={(e) => setField('customerName', e.target.value)} placeholder="Customer name" {...noAuto} /></label>
            <label>Customer Mobile<input value={form.customerMobile} onChange={(e) => setField('customerMobile', e.target.value)} placeholder="Mobile number (for your record)" inputMode="tel" {...noAuto} /></label>
          </div>
          <label>Customer Address<textarea rows="2" value={form.customerAddress} onChange={(e) => setField('customerAddress', e.target.value)} placeholder="Customer address" {...noAuto} /></label>
          <div className="form-grid">
            <label>Party's GSTIN No.<input value={form.partyGstin} onChange={(e) => setField('partyGstin', e.target.value)} placeholder="GSTIN (if any)" {...noAuto} /></label>
            <label>State<input value={form.partyState} onChange={(e) => setField('partyState', e.target.value)} {...noAuto} /></label>
            <label>State Code<input value={form.partyStateCode} onChange={(e) => setField('partyStateCode', e.target.value)} {...noAuto} /></label>
          </div>

          <h3>Items</h3>
          <div className="bill-picker">
            <input value={productQuery} onChange={(e) => searchProducts(e.target.value)} placeholder="Add from product — search bulb, pipe, wire..." {...noAuto} />
            {productResults.length > 0 && (
              <ul className="suggestions bill-suggestions">
                {productResults.map((row, idx) => (
                  <li key={idx}><button type="button" onClick={() => addProductRow(row)}>{row.label} — <span className="notranslate" translate="no">{inr(row.rate)}</span></button></li>
                ))}
              </ul>
            )}
          </div>
          {form.items.map((item, idx) => (
            <div className="bill-item-row" key={idx}>
              <input className="bill-particulars" value={item.particulars} onChange={(e) => setItem(idx, 'particulars', e.target.value)} placeholder={`Item ${idx + 1} particulars`} {...noAuto} />
              <input value={item.hsn} onChange={(e) => setItem(idx, 'hsn', e.target.value)} placeholder="HSN" {...noAuto} />
              <input value={item.qty} onChange={(e) => setItem(idx, 'qty', e.target.value)} placeholder="Qty" type="number" min="0" step="any" {...noAuto} />
              <input value={item.rate} onChange={(e) => setItem(idx, 'rate', e.target.value)} placeholder="Rate ₹" type="number" min="0" step="any" {...noAuto} />
              <span className="bill-item-amount notranslate" translate="no">{inr(r2((Number(item.qty) || 0) * (Number(item.rate) || 0)))}</span>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Remove item"
                onClick={() => setForm((f) => ({ ...f, items: f.items.length > 1 ? f.items.filter((_, n) => n !== idx) : [emptyRow()] }))}>×</button>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((f) => ({ ...f, items: [...f.items, emptyRow()] }))}>+ Add Item</button>

          <div className="form-grid">
            <label>CGST %<input value={form.cgstPercent} onChange={(e) => setField('cgstPercent', e.target.value)} type="number" min="0" step="any" placeholder="0" {...noAuto} /></label>
            <label>SGST %<input value={form.sgstPercent} onChange={(e) => setField('sgstPercent', e.target.value)} type="number" min="0" step="any" placeholder="0" {...noAuto} /></label>
          </div>
          <div className="bill-totals notranslate" translate="no">
            <p>Total: <strong>{inr(t.subtotal)}</strong></p>
            <p>CGST {Number(form.cgstPercent) || 0}%: <strong>{inr(t.cgstAmount)}</strong> · SGST {Number(form.sgstPercent) || 0}%: <strong>{inr(t.sgstAmount)}</strong></p>
            <p>Grand Total: <strong>{inr(t.grandTotal)}</strong></p>
            <p className="muted">Rupees {t.amountInWords}</p>
          </div>
          <div className="quick-row">
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Bill'}</button>
            <button type="button" className="btn btn-ghost" onClick={backToList}>Cancel</button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section>
      <h2 className="section-title">Bills</h2>
      <div className="toolbar">
        <button className="btn btn-primary btn-sm" onClick={() => blankForm()}>+ Create Bill</button>
        <input placeholder="Search invoice no / customer / mobile" value={search} onChange={(e) => setSearch(e.target.value)} {...noAuto} />
        <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button>
      </div>
      {error && <p className="alert alert-error">{error}</p>}
      {bills.length === 0 && <p className="muted">No bills yet. Create one with + Create Bill, or from an order.</p>}
      {bills.map((b) => (
        <div className="order-row" key={b._id}>
          <div className="order-main">
            <strong className="notranslate" translate="no">{b.invoiceNo}</strong>
            <span className="muted"> · {new Date(b.date).toLocaleDateString('en-IN')}{b.orderCode ? ` · Order ${b.orderCode}` : ''}</span>
            <p>{b.customerName || '—'}{b.customerMobile ? ` · ${b.customerMobile}` : ''}</p>
            <p>Grand Total: <strong className="notranslate" translate="no">{inr(b.grandTotal)}</strong></p>
          </div>
          <div className="order-actions">
            <button className="btn btn-primary btn-sm" onClick={() => viewBill(b)}>View / Print</button>
            <button className="btn btn-outline btn-sm" onClick={() => editBill(b)}>Edit</button>
            <button className="btn btn-danger btn-sm" onClick={() => deleteBill(b)}>Delete</button>
          </div>
        </div>
      ))}
    </section>
  );
}

// ---- HTML replica of Rohan's tax invoice template ----
