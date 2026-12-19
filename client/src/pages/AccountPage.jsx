import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, inr, SHOP } from '../services/api';
import { PRIORITY_AREAS } from '../utils/constants';
import { getGuestOrders } from '../utils/guestOrders';
import { BillDocument } from '../components/bill/BillDocument';
import { downloadBillPdf } from '../components/bill/downloadBill';

export function AccountPage() {
  const { user, setUser, logout, showToast } = useStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState({ name: '', mobile: '', email: '', password: '' });
  const [addr, setAddr] = useState({ label: 'Home', name: '', mobile: '', address: '', area: '', pincode: '' });
  const [error, setError] = useState('');
  const [guestStatus, setGuestStatus] = useState({});
  const [downloadBill, setDownloadBill] = useState(null);
  const [downloading, setDownloading] = useState('');
  const downloadRef = useRef(null);

  // Download button: fetch bill, render it hidden, save PDF directly.
  useEffect(() => {
    if (!downloadBill || !downloadRef.current) return;
    downloadBillPdf(downloadRef.current, downloadBill.invoiceNo)
      .catch(() => showToast('Download failed. Use View Bill, then Download there.'))
      .finally(() => { setDownloadBill(null); setDownloading(''); });
  }, [downloadBill]); // eslint-disable-line react-hooks/exhaustive-deps

  const startDownload = async (o, mobile) => {
    setDownloading(o.orderCode);
    try {
      const d = await api('/api/orders/bill', { method: 'POST', body: { orderCode: o.orderCode, mobile: mobile || o.mobile || '' } });
      setDownloadBill(d.bill);
    } catch (err) { showToast(err.message); setDownloading(''); }
  };
  const hiddenBill = downloadBill ? (
    <div aria-hidden="true" style={{ position: 'fixed', left: '-10000px', top: 0, width: '794px', background: '#fff' }}>
      <div ref={downloadRef}><BillDocument bill={downloadBill} /></div>
    </div>
  ) : null;

  // Guest order status is stale in localStorage — refresh it from server so
  // Download Bill appears the moment admin acknowledges/delivers.
  useEffect(() => {
    if (user) return;
    const guestOrders = getGuestOrders();
    if (!guestOrders.length) return;
    api('/api/orders/guest-status', {
      method: 'POST',
      body: { orders: guestOrders.map((o) => ({ orderCode: o.orderCode, mobile: o.mobile })) }
    }).then((d) => setGuestStatus(Object.fromEntries((d.statuses || []).map((x) => [x.orderCode, x]))))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setProfile({ name: user.name || '', mobile: user.mobile || '', email: user.email || '', password: '' });
    api('/api/orders/my').then((d) => setOrders(d.orders)).catch(() => {});
  }, [user]);

  const billAction = (o, mobile) => {
    const ready = o.billAvailable || (o.status !== 'cancelled' && (o.acknowledged || o.status === 'delivered'));
    if (o.status === 'cancelled') return <p className="muted">Order cancelled — no bill.</p>;
    if (!ready) return <p className="muted">Bill will be available after the shop acknowledges or delivers your order.</p>;
    return (
      <p>
        <Link className="btn btn-outline btn-sm" to={`/bill/${o.orderCode}`} state={{ mobile: mobile || o.mobile || '' }}>View Bill{o.billInvoiceNo ? ` ${o.billInvoiceNo}` : ''}</Link>{' '}
        <button className="btn btn-primary btn-sm" disabled={downloading === o.orderCode} onClick={() => startDownload(o, mobile)}>
          {downloading === o.orderCode ? 'Downloading...' : 'Download Bill'}
        </button>
      </p>
    );
  };

  if (!user) {
  const guestOrders = getGuestOrders();
  return (
    <main className="container narrow">
      <h1 className="page-title">My Orders</h1>
      <p className="alert alert-warning">You are not logged in. These orders are saved only on this phone/browser and may be deleted if you clear browser data or change phone. Login to save your orders permanently.</p>
      <p><Link className="btn btn-primary" to="/login">Login / Register</Link></p>
      {guestOrders.length === 0 && <p className="muted">No orders yet on this device.</p>}
      {guestOrders.map((saved) => {
        const o = { ...saved, ...(guestStatus[saved.orderCode] || {}) };
        return (
        <div key={o.orderCode} className="list-row"><div>
          <strong className="notranslate" translate="no">{o.orderCode}</strong> · {new Date(saved.createdAt).toLocaleString('en-IN')}{o.status ? <> · <span className="capitalize">{o.status}</span></> : null}
          <p>{saved.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ')}</p>
          <p>Total: <strong className="notranslate" translate="no">{inr(saved.total)}</strong> · For status call <a href={`tel:+91${SHOP.phones[0]}`} className="notranslate" translate="no">{SHOP.phones[0]}</a></p>
          {billAction(o, saved.mobile)}
        </div></div>
        );
      })}
      {hiddenBill}
    </main>
  );
}

  async function saveProfile(e) {
    e.preventDefault(); setError('');
    try { const d = await api('/api/auth/me', { method: 'PUT', body: profile }); setUser(d.user); showToast('Details saved'); }
    catch (err) { setError(err.message); }
  }
  async function addAddress(e) {
    e.preventDefault();
    try { const d = await api('/api/auth/me/addresses', { method: 'POST', body: addr }); setUser(d.user); setAddr({ label: 'Home', name: '', mobile: '', address: '', area: '', pincode: '' }); showToast('Address saved'); }
    catch (err) { setError(err.message); }
  }
  async function deleteAddress(id) {
    const d = await api(`/api/auth/me/addresses/${id}`, { method: 'DELETE' }); setUser(d.user);
  }
  const setP = (k) => (e) => setProfile((f) => ({ ...f, [k]: e.target.value }));
  const setA = (k) => (e) => setAddr((f) => ({ ...f, [k]: e.target.value }));

  return (
    <main className="container narrow">
      <h1 className="page-title">My Account</h1>
      {error && <p className="alert alert-error">{error}</p>}
      <h2 className="section-title">My Details</h2>
      <form onSubmit={saveProfile} className="form" autoComplete="off">
        <label>Name<input value={profile.name} onChange={setP('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Mobile<input value={profile.mobile} onChange={setP('mobile')} maxLength="10" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Email<input value={profile.email} onChange={setP('email')} type="email" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>New Password (leave blank to keep)<input type="password" value={profile.password} onChange={setP('password')} autoComplete="new-password" name="pal-new-password" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-lpignore="true" data-form-type="other" /></label>
        <button className="btn btn-primary">Save Details</button>
      </form>

      <h2 className="section-title">Saved Addresses</h2>
      {(user.addresses || []).map((a) => (
        <div key={a._id} className="list-row"><div><strong>{a.label}</strong><p>{a.name} · {a.mobile}</p><p>{a.address}, {a.area} {a.pincode}</p></div>
          <button className="btn btn-ghost btn-sm" onClick={() => deleteAddress(a._id)}>Delete</button></div>
      ))}
      <form onSubmit={addAddress} className="form" autoComplete="off">
        <label>Label<input value={addr.label} onChange={setA('label')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Name<input value={addr.name} onChange={setA('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Mobile<input value={addr.mobile} onChange={setA('mobile')} maxLength="10" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Address<textarea required value={addr.address} onChange={setA('address')} rows="2" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Area<input value={addr.area} onChange={setA('area')} list="priority-areas" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /><datalist id="priority-areas">{PRIORITY_AREAS.map((a) => <option key={a} value={a} />)}</datalist></label>
        <label>Pincode<input value={addr.pincode} onChange={setA('pincode')} maxLength="6" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <button className="btn btn-outline">Add Address</button>
      </form>

      <h2 className="section-title">Past Orders</h2>
      {orders.length === 0 && <p className="muted">No orders yet.</p>}
      {orders.map((o) => (
        <div key={o._id} className="list-row"><div>
          <strong className="notranslate" translate="no">{o.orderCode}</strong> · {new Date(o.createdAt).toLocaleString('en-IN')} · <span className="capitalize">{o.status}</span>
          <p>{o.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ')}</p>
          <p>Total: <strong className="notranslate" translate="no">{inr(o.total)}</strong> · For status call <a href={`tel:+91${SHOP.phones[0]}`} className="notranslate" translate="no">{SHOP.phones[0]}</a></p>
          {billAction(o, o.mobile)}
        </div></div>
      ))}
      <button className="btn btn-ghost" onClick={() => { logout(); navigate('/'); }}>Logout</button>
      {hiddenBill}
    </main>
  );
}
