import React, { useState, useEffect, useCallback } from 'react';
import { api, inr } from '../services/api';
import { OrderRow } from './Orders';

export function Sales() {
  const [range, setRange] = useState('all'); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [data, setData] = useState(null); const [error, setError] = useState('');
  const load = useCallback(() => {
    const qs = new URLSearchParams({ range, ...(range === 'custom' ? { from, to } : {}) });
    api(`/api/admin/sales?${qs}`).then(setData).catch((e) => setError(e.message));
  }, [range, from, to]);
  useEffect(() => { if (range !== 'custom' || (from && to)) load(); }, [load, range, from, to]);
  return (
    <section>
      <h2 className="section-title">Sales Report</h2>
      <div className="toolbar">
        {[['day', 'Today'], ['custom', 'Date to Date'], ['month', 'This Month'], ['year', 'This Year'], ['all', 'All']].map(([k, label]) => (
          <button key={k} className={`btn btn-sm ${range === k ? 'btn-primary' : 'btn-outline'}`} onClick={() => setRange(k)}>{label}</button>
        ))}
        {range === 'custom' && <><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} autoComplete="off" /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" /></>}
      </div>
      {error && <p className="alert alert-error">{error}</p>}
      {data && <>
        <div className="stat-grid">
          <div className="stat-card"><span>Total Sales</span><strong className="notranslate" translate="no">{inr(data.totalSales)}</strong></div>
          <div className="stat-card"><span>Delivered Orders</span><strong className="notranslate" translate="no">{data.deliveredCount}</strong></div>
        </div>
        <h3>Top Products</h3>
        {data.topProducts.length === 0 && <p className="muted">No delivered orders in this period.</p>}
        {data.topProducts.map((p) => (
          <div key={p.name} className="list-row"><span className="grow">{p.name}</span>
            <span className="notranslate" translate="no">× {p.quantity}</span><strong className="notranslate" translate="no">{inr(p.amount)}</strong></div>
        ))}
        <h3>Delivered Orders</h3>
        {data.orders.map((o) => <OrderRow key={o._id} order={o} compact />)}
      </>}
    </section>
  );
}
