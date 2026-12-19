import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../services/api';
import { OrderRow } from './Orders';

export function Dashboard() {
  const [d, setD] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api('/api/admin/dashboard').then(setD).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="alert alert-error">{error}</p>;
  if (!d) return <p className="muted">Loading dashboard...</p>;
  return (
    <section>
      <div className="stat-grid">
        <Link to="/admin/orders" className="stat-card"><span>New Orders Today</span><strong className="notranslate" translate="no">{d.newOrders}</strong></Link>
        <Link to="/admin/orders" className="stat-card"><span>Pending Orders</span><strong className="notranslate" translate="no">{d.pending}</strong></Link>
        <Link to="/admin/requests" className="stat-card"><span>Requests (Low Priority)</span><strong className="notranslate" translate="no">{d.requests}</strong></Link>
        <Link to="/admin/sales" className="stat-card"><span>Today's Sales</span><strong className="notranslate" translate="no">{inr(d.todaySales)}</strong></Link>
      </div>
      <div className="quick-row">
        <Link className="btn btn-primary btn-sm" to="/admin/products">Add / Manage Products</Link>
        <Link className="btn btn-outline btn-sm" to="/admin/orders">Orders</Link>
        <Link className="btn btn-outline btn-sm" to="/admin/banners">Banners</Link>
        <Link className="btn btn-outline btn-sm" to="/admin/sales">Sales Report</Link>
      </div>
      <h2 className="section-title">Latest Orders</h2>
      {d.latestOrders.length === 0 && <p className="muted">No orders yet.</p>}
      {d.latestOrders.map((o) => <OrderRow key={o._id} order={o} compact />)}
    </section>
  );
}
