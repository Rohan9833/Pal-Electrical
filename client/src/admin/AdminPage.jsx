import Bills from './bills/Bills';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdminRatings } from './AdminRatings';
import { Banners } from './Banners';
import { Categories } from './Categories';
import { Customers } from './Customers';
import { Dashboard } from './Dashboard';
import { MediaImages } from './MediaImages';
import { Orders } from './Orders';
import { Products } from './Products';
import { Sales } from './Sales';
import { Variants } from './Variants';
import { beep } from './utils/adminUtils';
import { LanguageLine } from '../components/layout/LanguageLine';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

const TABS = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['requests', 'Requests'],
  ['products', 'Products'], ['variants', 'Variants'], ['images', 'Images'], ['categories', 'Categories'],
  ['banners', 'Banners'], ['customers', 'Customers'], ['bills', 'Bills'], ['sales', 'Sales'], ['ratings', 'Ratings']
];

export default function AdminPage() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const { section = 'dashboard' } = useParams();
  const [alertCount, setAlertCount] = useState(0);
  const alertCountRef = useRef(0);

  const pollAlerts = useCallback(async () => {
    try { const d = await api('/api/admin/alerts'); setAlertCount(d.unacknowledged); alertCountRef.current = d.unacknowledged; }
    catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'admin') return undefined;
    pollAlerts();
    const poll = setInterval(pollAlerts, 8000);
    const sound = setInterval(() => { if (alertCountRef.current > 0) beep(); }, 4000); // repeats until acknowledged
    return () => { clearInterval(poll); clearInterval(sound); };
  }, [user, pollAlerts]);

  if (!user) return <main className="container narrow center"><h1 className="page-title">Admin</h1><p className="muted">Please login as admin.</p><Link className="btn btn-primary" to="/login">Login</Link></main>;
  if (user.role !== 'admin') return <main className="container narrow center"><h1 className="page-title">Admin</h1><p className="alert alert-error">This account is not an admin account.</p></main>;

  return (
    <main className="container admin">
      <div className="admin-head">
        <h1>Admin Panel</h1>
        <span className="muted">{user.name || user.mobile}</span>
        <Link className="btn btn-outline btn-sm" to="/">View Website</Link>
        <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/'); }}>Logout</button>
      </div>
      <LanguageLine />
      {alertCount > 0 && (
        <div className="alert-banner">
          <strong>{alertCount} new order{alertCount > 1 ? 's' : ''} waiting!</strong>
          <Link className="btn btn-primary btn-sm" to="/admin/orders">View &amp; Acknowledge</Link>
        </div>
      )}
      <nav className="admin-tabs">
        {TABS.map(([key, label]) => (
          <Link key={key} to={`/admin/${key}`} className={section === key ? 'on' : ''}>
            {label}{key === 'orders' && alertCount > 0 ? ` (${alertCount})` : ''}
          </Link>
        ))}
      </nav>
      {section === 'dashboard' && <Dashboard />}
      {section === 'orders' && <Orders priority="priority" onAck={pollAlerts} />}
      {section === 'requests' && <Orders priority="request" onAck={pollAlerts} />}
      {section === 'products' && <Products />}
      {section === 'variants' && <Variants />}
      {section === 'images' && <MediaImages />}
      {section === 'categories' && <Categories />}
      {section === 'banners' && <Banners />}
      {section === 'customers' && <Customers />}
      {section === 'bills' && <Bills />}
      {section === 'sales' && <Sales />}
      {section === 'ratings' && <AdminRatings />}
    </main>
  );
}
