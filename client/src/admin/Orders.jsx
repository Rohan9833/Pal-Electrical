import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, inr } from '../services/api';

export function OrderRow({ order, compact, onChange }) {
  const { showToast } = useStore();
  const navigate = useNavigate();
  async function act(path, body, msg) {
    try { await api(path, { method: 'POST', body }); showToast(msg); onChange && onChange(); }
    catch (e) { alert(e.message); }
  }
  return (
    <div className={`order-row ${order.status === 'new' && !order.acknowledged && order.priority === 'priority' ? 'order-new' : ''}`}>
      <div className="order-main">
        <strong className="notranslate" translate="no">{order.orderCode}</strong>
        <span className="muted"> · {new Date(order.createdAt).toLocaleString('en-IN')} · </span>
        <span className="capitalize">{order.status}</span>
        {order.priority === 'request' && <span className="tag">Low priority request</span>}
        <p><strong>{order.name}</strong> · <a href={`tel:+91${order.mobile}`} className="notranslate" translate="no">{order.mobile}</a>
          {' · '}<a href={`https://wa.me/91${order.mobile}`} target="_blank" rel="noreferrer">WhatsApp</a></p>
        <p>{order.address}, {order.area} {order.pincode}
          {order.lat && order.lng && <> · <a href={`https://www.google.com/maps?q=${order.lat},${order.lng}`} target="_blank" rel="noreferrer">Map Pin</a></>}</p>
        <ul className="order-items">
          {order.items.map((i, idx) => <li key={idx}>{i.productName} ({i.variantLabel}) × {i.quantity} — <span className="notranslate" translate="no">{inr(i.price * i.quantity)}</span></li>)}
        </ul>
        <p>Total: <strong className="notranslate" translate="no">{inr(order.total)}</strong> <span className="muted">+ delivery fee (decide on call)</span></p>
      </div>
      {!compact && (
        <div className="order-actions">
          {order.billId
            ? <button className="btn btn-outline btn-sm" onClick={() => navigate(`/admin/bills?bill=${order.billId}`)}>View Bill {order.billInvoiceNo || ''}</button>
            : <button className="btn btn-outline btn-sm" onClick={() => navigate(`/admin/bills?order=${order._id}`)}>Create Bill</button>}
        </div>
      )}
      {!compact && order.status === 'new' && (
        <div className="order-actions">
          {order.priority === 'priority' && !order.acknowledged && (
            <button className="btn btn-primary btn-sm" onClick={() => act(`/api/admin/orders/${order._id}/acknowledge`, {}, 'Order acknowledged')}>Acknowledge</button>
          )}
          <button className="btn btn-success btn-sm" onClick={() => act(`/api/admin/orders/${order._id}/status`, { status: 'delivered' }, 'Marked delivered')}>Delivered</button>
          <button className="btn btn-danger btn-sm" onClick={() => { if (window.confirm('Cancel this order?')) act(`/api/admin/orders/${order._id}/status`, { status: 'cancelled' }, 'Order cancelled'); }}>Cancelled</button>
        </div>
      )}
    </div>
  );
}

export function Orders({ priority, onAck }) {
  const [orders, setOrders] = useState([]); const [status, setStatus] = useState('');
  const [search, setSearch] = useState(''); const [error, setError] = useState('');
  const load = useCallback(() => {
    const qs = new URLSearchParams({ priority, limit: 50, ...(status ? { status } : {}), ...(search ? { search } : {}) });
    api(`/api/admin/orders?${qs}`).then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, [priority, status, search]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  return (
    <section>
      <h2 className="section-title">{priority === 'request' ? 'Requests (Low Priority — outside Andheri area, auto-delete after 15 days)' : 'Orders (Andheri & Nearby)'}</h2>
      <div className="toolbar">
        <input placeholder="Search name / mobile / order id" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} autoComplete="off">
          <option value="">All status</option><option value="new">New</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option>
        </select>
        <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button>
      </div>
      {error && <p className="alert alert-error">{error}</p>}
      {orders.length === 0 && <p className="muted">No {priority === 'request' ? 'requests' : 'orders'} found.</p>}
      {orders.map((o) => <OrderRow key={o._id} order={o} onChange={() => { load(); onAck && onAck(); }} />)}
    </section>
  );
}
