import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, compressImage, inr, uploadBannerVideo, uploadImage } from './api';
import { useStore } from './store';
import { AdminProductSkeletonRows, LanguageLine, Stars } from './components';
import Bills from './bills';

const TABS = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['requests', 'Requests'],
  ['products', 'Products'], ['variants', 'Variants'], ['images', 'Images'], ['categories', 'Categories'],
  ['banners', 'Banners'], ['customers', 'Customers'], ['bills', 'Bills'], ['sales', 'Sales'], ['ratings', 'Ratings']
];

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.frequency.value = 880; gain.gain.value = 0.15;
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); setTimeout(() => { osc.stop(); ctx.close(); }, 450);
  } catch { /* sound optional */ }
}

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

function Dashboard() {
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

function OrderRow({ order, compact, onChange }) {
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

function Orders({ priority, onAck }) {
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

const emptyItem = () => ({
  variantOf: '', name: '', description: '', category: '', subcategory: '', brand: '',
  images: [], featured: false, hidden: false,
  variantLabel: '', price: '', mrp: '', attributes: []
});

const ADMIN_PAGE_SIZE = 10; // never fetch all products at once

function Products() {
  const { showToast } = useStore();
  const [products, setProducts] = useState([]); const [search, setSearch] = useState('');
  const [page, setPage] = useState(1); const [total, setTotal] = useState(0); const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true); const [loadingMore, setLoadingMore] = useState(false);
  const [parentProduct, setParentProduct] = useState(null); const [parentMatches, setParentMatches] = useState([]);
  const [form, setForm] = useState(emptyItem());
  const [editing, setEditing] = useState(null); // { productId, variantId } when editing one existing item/variant
  const [categories, setCategories] = useState([]);
  const [bulkPercent, setBulkPercent] = useState(''); const [bulkCategory, setBulkCategory] = useState('');
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(''); const [showPreview, setShowPreview] = useState(true);
  const [parentQuery, setParentQuery] = useState(''); const [parentOpen, setParentOpen] = useState(false);
  const requestRef = useRef(0); const busyRef = useRef(false); const sentinelRef = useRef(null);
  const stateRef = useRef({}); stateRef.current = { page, totalPages, search };
  const hasMore = page < totalPages;

  const fetchPage = useCallback((pageToLoad, append, searchTerm) => {
    if (busyRef.current) return;
    busyRef.current = true;
    const requestId = requestRef.current;
    if (append) setLoadingMore(true); else setLoading(true);
    const qs = new URLSearchParams({ page: String(pageToLoad), limit: String(ADMIN_PAGE_SIZE) });
    if (searchTerm) qs.set('search', searchTerm);
    api(`/api/admin/products?${qs}`).then((d) => {
      if (requestRef.current !== requestId) return; // search changed mid-fetch
      setTotal(d.total); setTotalPages(d.totalPages || Math.max(1, Math.ceil(d.total / ADMIN_PAGE_SIZE)));
      setPage(pageToLoad);
      setProducts((prev) => {
        if (!append) return d.products;
        const seen = new Set(prev.map((x) => x._id));
        return [...prev, ...d.products.filter((x) => !seen.has(x._id))];
      });
    }).catch((e) => { if (requestRef.current === requestId) setError(e.message); })
      .finally(() => { if (requestRef.current === requestId) { busyRef.current = false; setLoading(false); setLoadingMore(false); } });
  }, []);

  // First 10; reset on search change (server-side search across all products).
  useEffect(() => {
    const t = setTimeout(() => {
      requestRef.current += 1; busyRef.current = false;
      setProducts([]); setPage(1); setTotalPages(1); setLoading(true); setLoadingMore(false);
      fetchPage(1, false, search.trim());
    }, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [search, fetchPage]);

  // Scroll: load next 10.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !busyRef.current) {
        fetchPage(stateRef.current.page + 1, true, stateRef.current.search.trim());
      }
    }, { rootMargin: '400px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, page, products.length, fetchPage]);

  // After add/edit/delete etc: refresh first page of current search.
  const load = useCallback(() => {
    requestRef.current += 1; busyRef.current = false;
    setPage(1); setTotalPages(1); setLoadingMore(false);
    fetchPage(1, false, stateRef.current.search.trim());
  }, [fetchPage]);

  // Variant-of selector: search-as-you-type, server-side, max 10.
  useEffect(() => {
    if (!parentOpen) return undefined;
    let stale = false;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ page: '1', limit: '10' });
      if (parentQuery.trim()) qs.set('search', parentQuery.trim());
      api(`/api/admin/products?${qs}`).then((d) => { if (!stale) setParentMatches(d.products); }).catch(() => { if (!stale) setParentMatches([]); });
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [parentOpen, parentQuery]);

  useEffect(() => { api('/api/categories').then((d) => setCategories(d.categories)).catch(() => {}); }, []);

  const subcategories = categories.find((c) => c._id === form.category)?.subcategories || [];
  const parent = parentProduct && parentProduct._id === form.variantOf ? parentProduct : null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setAttr = (ai, k, v) => setForm((f) => ({ ...f, attributes: f.attributes.map((a, j) => (j === ai ? { ...a, [k]: v } : a)) }));
  const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const resetForm = () => { setForm(emptyItem()); setEditing(null); setParentProduct(null); setParentQuery(''); setParentOpen(false); setError(''); };

  function selectParent(p) {
    setParentOpen(false); setParentQuery('');
    if (!p) { setParentProduct(null); set('variantOf', ''); return; }
    setParentProduct(p);
    setForm((f) => ({
      ...f, variantOf: p._id,
      name: p.name, description: f.description || p.description || '',
      category: p.category || f.category, subcategory: p.subcategory || '',
      brand: f.brand || p.brand || '', featured: !!p.featured, hidden: !!p.hidden
    }));
    showToast(`This will be added as a variant of ${p.name}`);
  }
  const visibleParentMatches = parentMatches.filter((p) => !editing || p._id !== editing.productId);

  const cleanAttrs = () => form.attributes.filter((a) => a.key.trim() && a.value.trim())
    .map((a) => ({ key: a.key.trim(), value: a.value.trim() }));
  const autoLabel = () => {
    const bits = cleanAttrs().filter((a) => a.key.toLowerCase() !== 'brand').map((a) => a.value);
    if (form.brand.trim() && !bits.join(' ').toLowerCase().includes(form.brand.trim().toLowerCase())) bits.push(form.brand.trim());
    return bits.join(' ') || form.name.trim();
  };

  async function save(e) {
    e.preventDefault(); setError('');
    if (!form.category) { setError('Please select a category.'); scrollToId('pf-category'); return; }
    if (!form.name.trim()) { setError('Please enter the product name.'); scrollToId('pf-details'); return; }
    if (form.price === '' || Number(form.price) < 0) { setError('Please enter the price.'); scrollToId('pf-price'); return; }
    const label = (editing ? form.variantLabel.trim() : '') || autoLabel();
    const item = {
      label, brand: form.brand.trim(), price: Number(form.price),
      mrp: form.mrp === '' ? null : Number(form.mrp),
      image: form.images[0] || '', attributes: cleanAttrs()
    };
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/admin/products/${editing.productId}/variants/${editing.variantId}`, {
          method: 'PUT',
          body: { ...item, images: form.images, parent: {
            name: form.name.trim(), description: form.description, category: form.category,
            subcategory: form.subcategory, images: form.images, featured: form.featured, hidden: form.hidden
          } }
        });
        showToast('Item updated');
      } else if (form.variantOf) {
        await api(`/api/admin/products/${form.variantOf}/variants`, { method: 'POST', body: { ...item, images: form.images } });
        showToast(`Added as variant of ${parent ? parent.name : 'product'}`);
      } else {
        await api('/api/admin/products', { method: 'POST', body: {
          name: form.name.trim(), description: form.description, category: form.category,
          subcategory: form.subcategory, brand: form.brand.trim(), images: form.images,
          featured: form.featured, hidden: form.hidden, variants: [item]
        } });
        showToast('Product added');
      }
      resetForm(); load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  function editVariant(p, v) {
    setParentProduct(p);
    setEditing({ productId: p._id, variantId: v._id });
    setParentOpen(false);
    setForm({
      variantOf: p._id, name: p.name, description: p.description || '',
      category: p.category || '', subcategory: p.subcategory || '',
      brand: v.brand || p.brand || '',
      images: [...new Set([v.image, ...(p.images || [])].filter(Boolean))],
      featured: !!p.featured, hidden: !!p.hidden,
      variantLabel: v.label || '', price: v.price, mrp: v.mrp ?? '',
      attributes: (v.attributes || []).filter((a) => a.key.toLowerCase() !== 'brand')
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function addVariantOf(p) {
    resetForm(); setParentProduct(p);
    setForm((f) => ({ ...f, variantOf: p._id, name: p.name, description: p.description || '',
      category: p.category || '', subcategory: p.subcategory || '', brand: p.brand || '',
      featured: !!p.featured, hidden: !!p.hidden }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function handleUpload(file) {
    try {
      const url = await uploadImage(await compressImage(file));
      setForm((f) => ({ ...f, images: [...f.images, url] }));
      showToast('Image uploaded');
    } catch (err) { alert(err.message); }
  }
  async function bulkPrice() {
    try {
      const d = await api('/api/admin/products/bulk-price', { method: 'POST', body: { percent: Number(bulkPercent), categoryName: bulkCategory } });
      showToast(`Prices updated for ${d.updated} products`); load();
    } catch (err) { alert(err.message); }
  }
  function downloadTemplate() {
    const csv = 'name,description,category,subcategory,brand,images,featured,variantLabel,variantAttributes,price,mrp\nLED Bulb,Energy saving LED bulb,Electricals,Lighting,Philips,https://placehold.co/600x600/png?text=LED+Bulb,yes,9W Philips,Watt=9W,99,149\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'products-template.csv'; a.click();
  }
  async function importCsv(file) {
    const rows = parseCsv(await file.text());
    try {
      const d = await api('/api/admin/products/bulk-import', { method: 'POST', body: { rows } });
      alert(`Imported ${d.created} products.${d.errors?.length ? '\nErrors:\n' + d.errors.join('\n') : ''}`);
      load();
    } catch (err) { alert(err.message); }
  }

  const photos = form.images.filter(Boolean);
  const catName = categories.find((c) => c._id === form.category)?.name || (parent && parent.categoryName) || '';
  const subName = subcategories.find((c) => c._id === form.subcategory)?.name || '';
  const previewImg = photos[0] || (parent && ((parent.images || [])[0] || '')) || '';
  const discount = Number(form.mrp) > Number(form.price) && Number(form.price) > 0
    ? Math.round((1 - Number(form.price) / Number(form.mrp)) * 100) : 0;
  const previewLabel = (editing ? form.variantLabel.trim() : '') || autoLabel();
  const steps = [
    { n: 1, label: 'Category', done: !!form.category, sub: catName, target: 'pf-category' },
    { n: 2, label: 'Details', done: !!form.name.trim(), sub: form.name, target: 'pf-details' },
    { n: 3, label: 'Photos & Price', done: form.price !== '', sub: form.price !== '' ? inr(Number(form.price)) : '', target: 'pf-photos' }
  ];
  const ATTR_SUGGESTIONS = ['Watt', 'Size', 'Material', 'Colour', 'Length', 'Rating', 'Pack Of'];
  const title = editing ? 'Edit Item' : form.variantOf ? 'Add Variant' : 'Add Product';

  return (
    <section className="pf-wrap">
      <h2 className="section-title">{title}</h2>
      {error && <p className="alert alert-error">{error}</p>}

      <div className="pf-steps" role="navigation" aria-label="Add product steps">
        {steps.map((st, i) => (
          <React.Fragment key={st.n}>
            {i > 0 && <span className={`pf-step-line ${steps[i - 1].done ? 'done' : ''}`} />}
            <button type="button" className={`pf-step ${st.done ? 'done' : ''} ${!st.done && steps.slice(0, i).every((x) => x.done) ? 'active' : ''}`} onClick={() => scrollToId(st.target)}>
              <span className="pf-step-dot">{st.done ? '✓' : st.n}</span>
              <span className="pf-step-text"><strong>{st.label}</strong>{st.sub && <small className="notranslate" translate="no">{st.sub}</small>}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      <form onSubmit={save} noValidate className="pf-layout" autoComplete="off">
        <div className="pf-main">
          <section className="pf-card pf-variantof" id="pf-variantof">
            <header className="pf-card-head"><h3>Variant of</h3>{form.variantOf && <span className="pf-done">✓</span>}</header>
            {editing ? (
              <p className="pf-parent-selected">
                <img className="thumb" src={previewImg || 'https://placehold.co/100x100/png?text=Item'} alt="" />
                <span><strong>{parent ? parent.name : form.name}</strong><small>Editing this item — changes apply to this variant{parent && parent.variants.length > 1 ? ' (name/category apply to all its variants)' : ''}.</small></span>
              </p>
            ) : (
              <>
                <div className="pf-chips">
                  <button type="button" className={`pf-chip ${!form.variantOf ? 'on' : ''}`} onClick={() => selectParent(null)}>None — new product</button>
                  {parent && <button type="button" className="pf-chip on" onClick={() => setParentOpen((x) => !x)}>{parent.name} ✓</button>}
                </div>
                <input className="pf-input pf-parent-search" value={parentQuery}
                  onChange={(e) => { setParentQuery(e.target.value); setParentOpen(true); }}
                  onFocus={() => setParentOpen(true)}
                  placeholder="Or search existing product — this item is a variant of…" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                {parentOpen && (
                  <div className="pf-parent-list">
                    {visibleParentMatches.map((p) => (
                      <button type="button" key={p._id} className="pf-parent-row" onClick={() => selectParent(p)}>
                        <img className="thumb" src={(p.variants?.[0]?.image) || (p.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt="" />
                        <span className="grow"><strong>{p.name}</strong>
                          <small>{p.categoryName}{p.subcategoryName ? ` / ${p.subcategoryName}` : ''} · {p.variants.length} variant(s)</small></span>
                        <span className="pf-parent-add">Attach</span>
                      </button>
                    ))}
                    {visibleParentMatches.length === 0 && <p className="muted pf-hint">No product matches. It will be added as a new product.</p>}
                  </div>
                )}
                <p className="muted pf-hint">{form.variantOf
                  ? `This item will attach to ${parent ? parent.name : 'the selected product'} as a new variant — own brand, price and photo.`
                  : 'Leave as None for a brand-new product. Pick an existing product only if this is another size / watt / brand of it.'}</p>
              </>
            )}
          </section>

          <section className="pf-card" id="pf-category">
            <header className="pf-card-head"><h3>1. Category{subName ? ` — ${subName}` : catName ? ` — ${catName}` : ''}</h3>{form.category && <span className="pf-done">✓</span>}</header>
            <div className="pf-chips">
              {categories.map((c) => (
                <button type="button" key={c._id} className={`pf-chip ${form.category === c._id ? 'on' : ''}`}
                  onClick={() => setForm((f) => ({ ...f, category: c._id, subcategory: '' }))}>{c.name}</button>
              ))}
              {categories.length === 0 && <p className="muted">Loading categories…</p>}
            </div>
            {form.category && (
              <>
                <p className="pf-label">Subcategory</p>
                <div className="pf-chips">
                  {subcategories.map((sc) => (
                    <button type="button" key={sc._id} className={`pf-chip pf-chip-sm ${form.subcategory === sc._id ? 'on' : ''}`}
                      onClick={() => set('subcategory', form.subcategory === sc._id ? '' : sc._id)}>{sc.name}</button>
                  ))}
                  {subcategories.length === 0 && <span className="muted">No subcategories for this category.</span>}
                </div>
              </>
            )}
          </section>

          <section className="pf-card" id="pf-details">
            <header className="pf-card-head"><h3>2. Product Details</h3>{form.name.trim() && <span className="pf-done">✓</span>}</header>
            <label className="pf-field">Product Name *
              <input className="pf-input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. LED Bulb" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>
            <label className="pf-field">Brand
              <input className="pf-input notranslate" translate="no" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Enter brand name (e.g. Philips)" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
            <label className="pf-field">Description
              <textarea className="pf-input" value={form.description} onChange={(e) => set('description', e.target.value)} rows="3" placeholder="e.g. Energy saving LED bulb, bright white light, 1 year warranty." autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
            <div className="pf-toggles">
              <label className="pf-toggle"><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} autoComplete="off" /><span>Featured / Best Seller</span></label>
              <label className="pf-toggle"><input type="checkbox" checked={form.hidden} onChange={(e) => set('hidden', e.target.checked)} autoComplete="off" /><span>Hidden from website</span></label>
            </div>
          </section>

          <section className="pf-card" id="pf-photos">
            <header className="pf-card-head"><h3>3. Product Photos ({photos.length})</h3>{photos.length > 0 && <span className="pf-done">✓</span>}</header>
            <div className="pf-photos">
              {photos.map((url, i) => (
                <div key={`${url}-${i}`} className="pf-photo">
                  <img src={url} alt={`Product ${i + 1}`} />
                  {i === 0 && <span className="pf-main-badge">MAIN</span>}
                  <button type="button" className="pf-photo-x" aria-label="Remove photo"
                    onClick={() => set('images', photos.filter((_, j) => j !== i))}>×</button>
                  {i > 0 && <button type="button" className="pf-photo-main" onClick={() => set('images', [url, ...photos.filter((_, j) => j !== i)])}>Make main</button>}
                </div>
              ))}
              <label className="pf-photo-add">
                <span className="pf-plus">📷</span><span>Take Photo</span>
                <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { if (e.target.files[0]) handleUpload(e.target.files[0]); e.target.value = ''; }} autoComplete="off" />
              </label>
              <label className="pf-photo-add">
                <span className="pf-plus">+</span><span>Upload Photo</span>
                <input type="file" accept="image/*" multiple hidden onChange={async (e) => { for (const file of e.target.files) await handleUpload(file); e.target.value = ''; }} autoComplete="off" />
              </label>
            </div>
            <p className="muted pf-hint">First photo is the main photo{form.variantOf && !editing ? ' for this variant (parent photo used if none)' : ''}. Full photo is kept, auto compressed. Customers can tap to view it full size.</p>
            <details className="pf-url">
              <summary>Paste photo link or type image name</summary>
              <div className="pf-url-row">
                <input className="pf-input" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="Paste image link or type image name (from Admin > Images)" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                <button type="button" className="btn btn-outline btn-sm" onClick={async () => {
                  const v = photoUrl.trim(); if (!v) return;
                  if (/^https?:\/\//i.test(v) || v.startsWith('/')) { set('images', [...photos, v]); setPhotoUrl(''); return; }
                  try { const d = await api(`/api/admin/media-images/resolve?name=${encodeURIComponent(v)}`); set('images', [...photos, d.url]); setPhotoUrl(''); showToast(`Image "${d.name}" added`); }
                  catch (err) { alert(err.message); }
                }}>Add</button>
              </div>
            </details>
          </section>

          <section className="pf-card" id="pf-price">
            <header className="pf-card-head"><h3>Price &amp; Details</h3>{form.price !== '' && <span className="pf-done">✓</span>}</header>
            {editing && (
              <label className="pf-field">Variant Name <small>(optional — auto-made from details + brand)</small>
                <input className="pf-input" value={form.variantLabel} onChange={(e) => set('variantLabel', e.target.value)} placeholder="e.g. 12W Philips" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
            )}
            <div className="pf-price-row">
              <label className="pf-field">Price ₹ *
                <input className="pf-input" type="number" inputMode="decimal" min="0" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="129" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              <label className="pf-field">MRP ₹ <small>(optional)</small>
                <input className="pf-input" type="number" inputMode="decimal" min="0" value={form.mrp} onChange={(e) => set('mrp', e.target.value)} placeholder="199" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              {discount > 0 && <span className="pf-off">{discount}% OFF</span>}
            </div>
            <p className="pf-label">Details (size, watt, material…)</p>
            <div className="pf-attrs">
              {form.attributes.map((a, ai) => (
                <div key={ai} className="pf-attr">
                  <input className="pf-input pf-attr-key" placeholder="Field" value={a.key} onChange={(e) => setAttr(ai, 'key', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                  <span className="pf-attr-colon">:</span>
                  <input className="pf-input" placeholder="Value" value={a.value} onChange={(e) => setAttr(ai, 'value', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                  <button type="button" className="pf-attr-x" aria-label="Remove field" onClick={() => set('attributes', form.attributes.filter((_, j) => j !== ai))}>×</button>
                </div>
              ))}
            </div>
            <div className="pf-chips pf-suggest">
              {ATTR_SUGGESTIONS.filter((k) => !form.attributes.some((a) => a.key.toLowerCase() === k.toLowerCase())).map((k) => (
                <button type="button" key={k} className="pf-chip pf-chip-sm pf-chip-dashed"
                  onClick={() => set('attributes', [...form.attributes.filter((a) => a.key || a.value), { key: k, value: '' }])}>+ {k}</button>
              ))}
              <button type="button" className="pf-chip pf-chip-sm pf-chip-dashed"
                onClick={() => set('attributes', [...form.attributes, { key: '', value: '' }])}>+ Custom field</button>
            </div>
          </section>
        </div>

        <aside className="pf-preview-wrap">
          <button type="button" className="pf-preview-toggle" onClick={() => setShowPreview((x) => !x)}>
            Customer Preview {showPreview ? '▾' : '▸'}
          </button>
          {showPreview && (
            <div className="pf-preview card">
              <div className="card-img">
                {previewImg ? <img src={previewImg} alt={form.name || 'Product preview'} /> : <span className="pf-preview-empty">No photo yet</span>}
                {form.featured && <span className="badge">Best Seller</span>}
              </div>
              <div className="card-body">
                {form.brand && <span className="card-brand notranslate" translate="no">{form.brand}</span>}
                <span className="card-name">{form.name || 'Product name'}</span>
                <span className="card-variant">{previewLabel || 'Variant name'}{catName ? ` · ${catName}` : ''}</span>
                <span className="price notranslate" translate="no">
                  <strong>{form.price !== '' ? inr(Number(form.price)) : '₹ —'}</strong>
                  {discount > 0 && <><s>{inr(Number(form.mrp))}</s><em>{discount}% off</em></>}
                </span>
                {cleanAttrs().length > 0 && (
                  <span className="pf-preview-attrs notranslate" translate="no">
                    {cleanAttrs().map((a) => `${a.key}: ${a.value}`).join(' · ')}
                  </span>
                )}
                {form.hidden && <span className="tag">Hidden from website</span>}
              </div>
            </div>
          )}
        </aside>

        <div className="pf-actionbar">
          {(editing || form.variantOf) && <button type="button" className="btn btn-ghost" onClick={resetForm}>Cancel</button>}
          <button type="submit" className="btn btn-primary pf-save" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : form.variantOf ? `Add as Variant of ${parent ? parent.name : 'Product'}` : 'Add Product'}
          </button>
        </div>
      </form>

      <div className="admin-tools">
        <h3>Bulk Tools</h3>
        <div className="toolbar">
          <button className="btn btn-outline btn-sm" onClick={downloadTemplate}>Download CSV Template</button>
          <label className="file-label inline">Import CSV (Excel template saved as CSV)
            <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} autoComplete="off" /></label>
        </div>
        <div className="toolbar">
          <input type="number" placeholder="Percent e.g. 5 or -5" value={bulkPercent} onChange={(e) => setBulkPercent(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <select value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} autoComplete="off">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
          </select>
          <button className="btn btn-outline btn-sm" onClick={bulkPrice}>Bulk Price Change %</button>
        </div>
      </div>

      <h2 className="section-title">All Products</h2>
      <div className="toolbar"><input placeholder="Search products in admin..." value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></div>
      {products.map((p) => (
        <div key={p._id} className="pf-product-block">
          <div className="list-row">
            <img className="thumb" src={(p.variants?.[0]?.image) || (p.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt={p.name} />
            <div className="grow">
              <strong>{p.name}</strong> {p.hidden && <span className="tag">Hidden</span>} {p.featured && <span className="tag">Featured</span>}
              <p className="muted">{p.categoryName}{p.subcategoryName ? ` / ${p.subcategoryName}` : ''} · {p.variants.length} variant(s)</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => addVariantOf(p)}>+ Add Variant</button>
            <button className="btn btn-outline btn-sm" onClick={async () => { await api(`/api/admin/products/${p._id}/duplicate`, { method: 'POST' }); showToast('Product duplicated'); load(); }}>Duplicate</button>
            <button className="btn btn-outline btn-sm" onClick={async () => {
              await api(`/api/admin/products/${p._id}`, { method: 'PUT', body: { ...p, hidden: !p.hidden } }); load();
            }}>{p.hidden ? 'Show' : 'Hide'}</button>
            <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm(`Delete ${p.name} and all its variants?`)) { await api(`/api/admin/products/${p._id}`, { method: 'DELETE' }); load(); } }}>Delete</button>
          </div>
          <div className="pf-variant-rows">
            {p.variants.map((v) => (
              <div key={v._id} className="pf-variant-row">
                <img className="thumb pf-thumb-sm" src={v.image || (p.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt={v.label} />
                <div className="grow">
                  <strong className="notranslate" translate="no">{v.label}</strong>
                  <p className="muted">
                    {(v.brand || p.brand) && <span className="notranslate" translate="no">{v.brand || p.brand} · </span>}
                    <span className="notranslate" translate="no">{inr(v.price)}{v.mrp ? ` (MRP ${inr(v.mrp)})` : ''}</span>
                    {(v.attributes || []).length > 0 && <span className="notranslate" translate="no"> · {v.attributes.map((a) => `${a.key}: ${a.value}`).join(' · ')}</span>}
                  </p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => editVariant(p, v)}>Edit</button>
                {p.variants.length > 1 && (
                  <button className="btn btn-ghost btn-sm pf-remove" onClick={async () => {
                    if (window.confirm(`Remove variant ${v.label} from ${p.name}?`)) {
                      await api(`/api/admin/products/${p._id}/variants/${v._id}`, { method: 'DELETE' }); load();
                    }
                  }}>Remove</button>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      {loading && products.length === 0 && <AdminProductSkeletonRows count={ADMIN_PAGE_SIZE} />}
      {loadingMore && <AdminProductSkeletonRows count={3} />}
      <div ref={sentinelRef} aria-hidden="true" />
      {!hasMore && !loadingMore && products.length > 0 && <p className="muted center">Showing {products.length} of {total} products.</p>}
      {!loading && products.length === 0 && <p className="muted center">No products found.</p>}
    </section>
  );
}

const emptyVariant = () => ({
  label: '', brand: '', description: '', price: '', mrp: '',
  images: [], featured: false, hidden: false, attributes: []
});

// Admin > Variants: pick a product, add unlimited variants. Each variant can
// differ fully — name, brand, price/MRP, colour/details, description, photos.
function Variants() {
  const { showToast } = useStore();
  const [query, setQuery] = useState(''); const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyVariant());
  const [editingId, setEditingId] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);

  // Product selector: search-as-you-type, server-side, max 10 (never all).
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ page: '1', limit: '10' });
      if (query.trim()) qs.set('search', query.trim());
      api(`/api/admin/products?${qs}`)
        .then((d) => { if (!stale) setResults(d.products); })
        .catch((e) => { if (!stale) setError(e.message); });
    }, query ? 250 : 0);
    return () => { stale = true; clearTimeout(t); };
  }, [query]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setAttr = (ai, k, v) => setForm((f) => ({ ...f, attributes: f.attributes.map((a, j) => (j === ai ? { ...a, [k]: v } : a)) }));
  const cleanAttrs = () => form.attributes.filter((a) => a.key.trim() && a.value.trim())
    .map((a) => ({ key: a.key.trim(), value: a.value.trim() }));
  const ATTR_SUGGESTIONS = ['Colour', 'Size', 'Watt', 'Material', 'Length', 'Rating', 'Pack Of'];

  function selectProduct(p) {
    setSelected(p); setEditingId(null); setError('');
    setForm({ ...emptyVariant(), brand: p.brand || '' });
  }
  function resetVariantForm(product) {
    setEditingId(null); setPhotoUrl('');
    setForm({ ...emptyVariant(), brand: (product && product.brand) || '' });
  }
  function editVariant(v) {
    setEditingId(v._id); setError('');
    setForm({
      label: v.label || '', brand: v.brand || '', description: v.description || '',
      price: v.price, mrp: v.mrp ?? '',
      images: [...new Set([...(v.images || []), v.image].filter(Boolean))],
      featured: !!v.featured, hidden: !!v.hidden,
      attributes: (v.attributes || []).map((a) => ({ key: a.key, value: a.value }))
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function handleUpload(file) {
    try {
      const url = await uploadImage(await compressImage(file));
      setForm((f) => ({ ...f, images: [...f.images, url] }));
      showToast('Image uploaded');
    } catch (err) { alert(err.message); }
  }
  async function save(e) {
    e.preventDefault(); setError('');
    if (!selected) { setError('Please select a product first.'); return; }
    if (!form.label.trim()) { setError('Please enter the variant name.'); return; }
    if (form.price === '' || Number(form.price) < 0) { setError('Please enter the price.'); return; }
    const body = {
      label: form.label.trim(), brand: form.brand.trim(), description: form.description,
      price: Number(form.price), mrp: form.mrp === '' ? null : Number(form.mrp),
      image: form.images[0] || '', variantImages: form.images,
      featured: form.featured, hidden: form.hidden, attributes: cleanAttrs()
    };
    setSaving(true);
    try {
      const d = editingId
        ? await api(`/api/admin/products/${selected._id}/variants/${editingId}`, { method: 'PUT', body })
        : await api(`/api/admin/products/${selected._id}/variants`, { method: 'POST', body });
      setSelected(d.product);
      setResults((prev) => prev.map((p) => (p._id === d.product._id ? d.product : p)));
      showToast(editingId ? 'Variant updated' : `Variant added to ${d.product.name} — add another if you want`);
      resetVariantForm(d.product); // stay on page, ready for next variant
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  async function removeVariant(v) {
    if (!window.confirm(`Remove variant ${v.label} from ${selected.name}?`)) return;
    try {
      const d = await api(`/api/admin/products/${selected._id}/variants/${v._id}`, { method: 'DELETE' });
      setSelected(d.product);
      setResults((prev) => prev.map((p) => (p._id === d.product._id ? d.product : p)));
      if (editingId === v._id) resetVariantForm(d.product);
      showToast('Variant removed');
    } catch (err) { alert(err.message); }
  }

  const photos = form.images.filter(Boolean);
  return (
    <section className="pf-wrap">
      <h2 className="section-title">Variants</h2>
      <p className="muted pf-hint">Select a product, then add its variants one by one — unlimited. Every variant can have its own name, brand, price, colour/details, description and photos. Customers see all variants on the product page and can switch between them.</p>
      {error && <p className="alert alert-error">{error}</p>}

      <section className="pf-card">
        <header className="pf-card-head"><h3>1. Select Product</h3>{selected && <span className="pf-done">✓</span>}</header>
        <input className="pf-input" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search product by name or brand..." autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        <div className="pf-parent-list">
          {results.map((p) => (
            <button type="button" key={p._id} className="pf-parent-row" onClick={() => selectProduct(p)}>
              <img className="thumb" src={(p.variants?.[0]?.image) || (p.variants?.[0]?.images || [])[0] || (p.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt="" />
              <span className="grow"><strong>{p.name}</strong>
                <small>{[p.brand, p.categoryName].filter(Boolean).join(' · ')} · {p.variants.length} variant(s)</small></span>
              <span className="pf-parent-add">{selected && selected._id === p._id ? 'Selected ✓' : 'Select'}</span>
            </button>
          ))}
          {results.length === 0 && <p className="muted pf-hint">No product matches. Add the product first from Products tab.</p>}
        </div>
      </section>

      {selected && (
        <>
          <section className="pf-card">
            <header className="pf-card-head"><h3>{selected.name} — {selected.variants.length} variant(s)</h3></header>
            <div className="pf-variant-rows">
              {selected.variants.map((v) => (
                <div key={v._id} className="pf-variant-row">
                  <img className="thumb pf-thumb-sm" src={v.image || (v.images || [])[0] || (selected.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt={v.label} />
                  <div className="grow">
                    <strong className="notranslate" translate="no">{v.label}</strong>
                    {v.featured && <span className="tag">Featured</span>}{v.hidden && <span className="tag">Hidden</span>}
                    <p className="muted">
                      {(v.brand || selected.brand) && <span className="notranslate" translate="no">{v.brand || selected.brand} · </span>}
                      <span className="notranslate" translate="no">{inr(v.price)}{v.mrp ? ` (MRP ${inr(v.mrp)})` : ''}</span>
                      {(v.attributes || []).length > 0 && <span className="notranslate" translate="no"> · {v.attributes.map((a) => `${a.key}: ${a.value}`).join(' · ')}</span>}
                    </p>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => editVariant(v)}>Edit</button>
                  {selected.variants.length > 1 && (
                    <button type="button" className="btn btn-ghost btn-sm pf-remove" onClick={() => removeVariant(v)}>Remove</button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <form onSubmit={save} noValidate autoComplete="off">
            <section className="pf-card">
              <header className="pf-card-head"><h3>{editingId ? 'Edit Variant' : `2. Add Variant of ${selected.name}`}</h3></header>
              <label className="pf-field">Variant Name *
                <input className="pf-input" value={form.label} onChange={(e) => set('label', e.target.value)} placeholder="e.g. Red 12W" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              <label className="pf-field">Brand
                <input className="pf-input notranslate" translate="no" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Enter brand name (e.g. Philips)" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              <label className="pf-field">Description
                <textarea className="pf-input" value={form.description} onChange={(e) => set('description', e.target.value)} rows="3" placeholder="Description for this variant only (optional)" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              <div className="pf-price-row">
                <label className="pf-field">Price ₹ *
                  <input className="pf-input" type="number" inputMode="decimal" min="0" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="129" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
                <label className="pf-field">MRP ₹ <small>(optional)</small>
                  <input className="pf-input" type="number" inputMode="decimal" min="0" value={form.mrp} onChange={(e) => set('mrp', e.target.value)} placeholder="199" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
              </div>
              <p className="pf-label">Details (colour, size, watt, material…)</p>
              <div className="pf-attrs">
                {form.attributes.map((a, ai) => (
                  <div key={ai} className="pf-attr">
                    <input className="pf-input pf-attr-key" placeholder="Field" value={a.key} onChange={(e) => setAttr(ai, 'key', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                    <span className="pf-attr-colon">:</span>
                    <input className="pf-input" placeholder="Value" value={a.value} onChange={(e) => setAttr(ai, 'value', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                    <button type="button" className="pf-attr-x" aria-label="Remove field" onClick={() => set('attributes', form.attributes.filter((_, j) => j !== ai))}>×</button>
                  </div>
                ))}
              </div>
              <div className="pf-chips pf-suggest">
                {ATTR_SUGGESTIONS.filter((k) => !form.attributes.some((a) => a.key.toLowerCase() === k.toLowerCase())).map((k) => (
                  <button type="button" key={k} className="pf-chip pf-chip-sm pf-chip-dashed"
                    onClick={() => set('attributes', [...form.attributes.filter((a) => a.key || a.value), { key: k, value: '' }])}>+ {k}</button>
                ))}
                <button type="button" className="pf-chip pf-chip-sm pf-chip-dashed"
                  onClick={() => set('attributes', [...form.attributes, { key: '', value: '' }])}>+ Custom field</button>
              </div>
              <div className="pf-toggles">
                <label className="pf-toggle"><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} autoComplete="off" /><span>Featured / Best Seller</span></label>
                <label className="pf-toggle"><input type="checkbox" checked={form.hidden} onChange={(e) => set('hidden', e.target.checked)} autoComplete="off" /><span>Hidden from website</span></label>
              </div>
            </section>

            <section className="pf-card">
              <header className="pf-card-head"><h3>Variant Photos ({photos.length})</h3></header>
              <div className="pf-photos">
                {photos.map((url, i) => (
                  <div key={`${url}-${i}`} className="pf-photo">
                    <img src={url} alt={`Variant ${i + 1}`} />
                    {i === 0 && <span className="pf-main-badge">MAIN</span>}
                    <button type="button" className="pf-photo-x" aria-label="Remove photo"
                      onClick={() => set('images', photos.filter((_, j) => j !== i))}>×</button>
                    {i > 0 && <button type="button" className="pf-photo-main" onClick={() => set('images', [url, ...photos.filter((_, j) => j !== i)])}>Make main</button>}
                  </div>
                ))}
                <label className="pf-photo-add">
                  <span className="pf-plus">📷</span><span>Take Photo</span>
                  <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { if (e.target.files[0]) handleUpload(e.target.files[0]); e.target.value = ''; }} autoComplete="off" />
                </label>
                <label className="pf-photo-add">
                  <span className="pf-plus">+</span><span>Upload Photo</span>
                  <input type="file" accept="image/*" multiple hidden onChange={async (e) => { for (const file of e.target.files) await handleUpload(file); e.target.value = ''; }} autoComplete="off" />
                </label>
              </div>
              <details className="pf-url">
                <summary>Paste photo link or type image name</summary>
                <div className="pf-url-row">
                  <input className="pf-input" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="Paste image link or type image name (from Admin > Images)" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={async () => {
                    const v = photoUrl.trim(); if (!v) return;
                    if (/^https?:\/\//i.test(v) || v.startsWith('/')) { set('images', [...photos, v]); setPhotoUrl(''); return; }
                    try { const d = await api(`/api/admin/media-images/resolve?name=${encodeURIComponent(v)}`); set('images', [...photos, d.url]); setPhotoUrl(''); showToast(`Image "${d.name}" added`); }
                    catch (err) { alert(err.message); }
                  }}>Add</button>
                </div>
              </details>
            </section>

            <div className="pf-actionbar">
              {editingId && <button type="button" className="btn btn-ghost" onClick={() => resetVariantForm(selected)}>Cancel Edit</button>}
              <button type="submit" className="btn btn-primary pf-save" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save Variant' : `Add Variant to ${selected.name}`}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((c) => c.trim() !== '')) rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] || '').trim()])));
}

function Categories() {
  const { showToast } = useStore();
  const [items, setItems] = useState([]); const [form, setForm] = useState({ name: '', parent: '' });
  const [editingId, setEditingId] = useState(null);
  const load = () => api('/api/admin/categories').then((d) => setItems(d.items)).catch((e) => alert(e.message));
  useEffect(() => { load(); }, []);
  const roots = items.filter((c) => !c.parent);
  async function save(e) {
    e.preventDefault();
    try {
      if (editingId) await api(`/api/admin/categories/${editingId}`, { method: 'PUT', body: { ...form, parent: form.parent || null } });
      else await api('/api/admin/categories', { method: 'POST', body: { ...form, parent: form.parent || null } });
      setForm({ name: '', parent: '' }); setEditingId(null); showToast('Category saved'); load();
    } catch (err) { alert(err.message); }
  }
  return (
    <section>
      <h2 className="section-title">Categories &amp; Subcategories</h2>
      <form onSubmit={save} className="form admin-form" autoComplete="off">
        <label>Name<input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Lighting" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>
        <label>Parent Category (leave empty for main category)
          <select value={form.parent} onChange={(e) => setForm((f) => ({ ...f, parent: e.target.value }))} autoComplete="off">
            <option value="">— Main category —</option>
            {roots.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select></label>
        <div className="quick-row"><button className="btn btn-primary">{editingId ? 'Save' : 'Add Category'}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={() => { setForm({ name: '', parent: '' }); setEditingId(null); }}>Cancel</button>}</div>
      </form>
      {roots.map((c) => (
        <div key={c._id}>
          <div className="list-row"><strong className="grow">{c.name}</strong>
            <button className="btn btn-outline btn-sm" onClick={() => { setEditingId(c._id); setForm({ name: c.name, parent: '' }); }}>Edit</button>
            <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm(`Delete ${c.name}?`)) { await api(`/api/admin/categories/${c._id}`, { method: 'DELETE' }); load(); } }}>Delete</button></div>
          {items.filter((s) => String(s.parent) === String(c._id)).map((s) => (
            <div key={s._id} className="list-row indent"><span className="grow">↳ {s.name}</span>
              <button className="btn btn-outline btn-sm" onClick={() => { setEditingId(s._id); setForm({ name: s.name, parent: String(s.parent) }); }}>Edit</button>
              <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm(`Delete ${s.name}?`)) { await api(`/api/admin/categories/${s._id}`, { method: 'DELETE' }); load(); } }}>Delete</button></div>
          ))}
        </div>
      ))}
    </section>
  );
}

function SimpleCrud({ title, path, fields }) {
  const { showToast } = useStore();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(Object.fromEntries(fields.map(([k]) => [k, ''])));
  const [editingId, setEditingId] = useState(null);
  const load = () => api(`/api/admin/${path}`).then((d) => setItems(d.items)).catch((e) => alert(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [path]);
  async function save(e) {
    e.preventDefault();
    try {
      if (editingId) await api(`/api/admin/${path}/${editingId}`, { method: 'PUT', body: form });
      else await api(`/api/admin/${path}`, { method: 'POST', body: form });
      setForm(Object.fromEntries(fields.map(([k]) => [k, '']))); setEditingId(null); showToast('Saved'); load();
    } catch (err) { alert(err.message); }
  }
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <form onSubmit={save} className="form admin-form" autoComplete="off">
        {fields.map(([k, label]) => <label key={k}>{label}<input required value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>)}
        <div className="quick-row"><button className="btn btn-primary">{editingId ? 'Save' : `Add ${title.slice(0, -1)}`}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={() => setEditingId(null)}>Cancel</button>}</div>
      </form>
      {items.map((item) => (
        <div key={item._id} className="list-row"><strong className="grow notranslate" translate="no">{item.name}</strong>
          <button className="btn btn-outline btn-sm" onClick={() => { setEditingId(item._id); setForm({ name: item.name }); }}>Edit</button>
          <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm(`Delete ${item.name}?`)) { await api(`/api/admin/${path}/${item._id}`, { method: 'DELETE' }); load(); } }}>Delete</button></div>
      ))}
    </section>
  );
}

function Banners() {
  const { showToast } = useStore();
  const empty = { title: '', paragraph: '', mediaUrl: '', mediaType: 'image', startAt: '', endAt: '', active: true, manuallyEnded: false, sortOrder: 0 };
  const [items, setItems] = useState([]); const [form, setForm] = useState(empty); const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState('');
  const load = () => api('/api/admin/banners').then((d) => setItems(d.items)).catch((e) => alert(e.message));
  useEffect(() => { load(); }, []);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function save(e) {
    e.preventDefault();
    const body = { ...form, startAt: form.startAt || null, endAt: form.endAt || null };
    try {
      if (editingId) await api(`/api/admin/banners/${editingId}`, { method: 'PUT', body });
      else await api('/api/admin/banners', { method: 'POST', body });
      setForm(empty); setEditingId(null); showToast('Banner saved'); load();
    } catch (err) { alert(err.message); }
  }
  async function uploadBanner(file) {
    try {
      const isVideo = file.type.startsWith('video');
      let url;
      if (isVideo) {
        // Direct browser -> Cloudinary (signed); big videos can't go via Vercel.
        setUploading('Uploading video... 0%');
        url = await uploadBannerVideo(file, (pct) => setUploading(`Uploading video... ${pct}%`));
      } else {
        setUploading('Uploading image...');
        url = await uploadImage(await compressImage(file, 1200));
      }
      set('mediaUrl', url); set('mediaType', isVideo ? 'video' : 'image');
      showToast('Banner media uploaded');
    } catch (err) { alert(err.message); } finally { setUploading(''); }
  }
  const toLocal = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
  return (
    <section>
      <h2 className="section-title">Homepage Banners (optional, multiple allowed)</h2>
      <form onSubmit={save} className="form admin-form" autoComplete="off">
        <label>Banner Title (shown on banner + detail page)<input required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Diwali Scheme" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Detail Page Paragraph<textarea value={form.paragraph} onChange={(e) => set('paragraph', e.target.value)} rows="4" placeholder="Full scheme details shown when customer clicks the banner..." autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Image / Video URL<input required value={form.mediaUrl} onChange={(e) => set('mediaUrl', e.target.value)} placeholder="https://..." autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label className="file-label">Or upload banner image/video<input type="file" accept="image/*,video/*" disabled={!!uploading} onChange={(e) => { if (e.target.files[0]) uploadBanner(e.target.files[0]); e.target.value = ''; }} autoComplete="off" /></label>
        {uploading && <p className="muted">{uploading} Please wait, do not close this page.</p>}
        <div className="form-grid">
          <label>Type<select value={form.mediaType} onChange={(e) => set('mediaType', e.target.value)} autoComplete="off"><option value="image">Image</option><option value="video">Video</option></select></label>
          <label>Start Date/Time<input type="datetime-local" value={form.startAt} onChange={(e) => set('startAt', e.target.value)} autoComplete="off" /></label>
          <label>End Date/Time<input type="datetime-local" value={form.endAt} onChange={(e) => set('endAt', e.target.value)} autoComplete="off" /></label>
          <label>Sort Order<input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        </div>
        <div className="check-row">
          <label><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} autoComplete="off" /> Active</label>
          <label><input type="checkbox" checked={form.manuallyEnded} onChange={(e) => set('manuallyEnded', e.target.checked)} autoComplete="off" /> Manually ended</label>
        </div>
        <div className="quick-row"><button className="btn btn-primary">{editingId ? 'Save Banner' : 'Add Banner'}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={() => { setForm(empty); setEditingId(null); }}>Cancel</button>}</div>
      </form>
      {items.map((b) => (
        <div key={b._id} className="list-row">
          {b.mediaType === 'video' ? <video className="thumb" src={b.mediaUrl} muted /> : <img className="thumb" src={b.mediaUrl} alt={b.title} />}
          <div className="grow"><strong>{b.title}</strong>
            <p className="muted">{b.manuallyEnded ? 'Ended manually' : b.active ? 'Active' : 'Inactive'}
              {b.startAt ? ` · from ${new Date(b.startAt).toLocaleString('en-IN')}` : ''}{b.endAt ? ` · till ${new Date(b.endAt).toLocaleString('en-IN')}` : ''}</p></div>
          <Link className="btn btn-outline btn-sm" to={`/banner/${b._id}`}>View</Link>
          <button className="btn btn-outline btn-sm" onClick={() => { setEditingId(b._id); setForm({ ...b, startAt: toLocal(b.startAt), endAt: toLocal(b.endAt) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
          {!b.manuallyEnded && <button className="btn btn-outline btn-sm" onClick={async () => { await api(`/api/admin/banners/${b._id}/end`, { method: 'POST' }); showToast('Banner ended'); load(); }}>End Now</button>}
          <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm('Delete this banner?')) { await api(`/api/admin/banners/${b._id}`, { method: 'DELETE' }); load(); } }}>Delete</button>
        </div>
      ))}
    </section>
  );
}

function Customers() {
  const { showToast, startImpersonation } = useStore();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]); const [search, setSearch] = useState('');
  const load = useCallback(() => {
    api(`/api/admin/customers?limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`)
      .then((d) => setCustomers(d.customers)).catch((e) => alert(e.message));
  }, [search]);
  useEffect(() => { load(); }, [load]);

  async function loginAs(c) {
    try {
      const d = await api(`/api/admin/customers/${c.id}/login-as`, { method: 'POST' });
      startImpersonation(d.token, d.user);
      showToast(`Viewing as ${c.name || c.mobile}`);
      navigate('/account');
    } catch (e) { alert(e.message); }
  }
  async function resetPassword(c) {
    const password = window.prompt(`Set new password for ${c.name || c.mobile} (min 6 characters). Tell it to the customer on call:`);
    if (!password) return;
    try { await api(`/api/admin/customers/${c.id}/reset-password`, { method: 'POST', body: { password } }); showToast('Password reset done'); }
    catch (e) { alert(e.message); }
  }
  async function editCustomer(c) {
    const name = window.prompt('Customer name:', c.name || ''); if (name === null) return;
    const mobile = window.prompt('Customer mobile:', c.mobile || ''); if (mobile === null) return;
    try { await api(`/api/admin/customers/${c.id}`, { method: 'PUT', body: { name, mobile } }); showToast('Customer updated'); load(); }
    catch (e) { alert(e.message); }
  }
  return (
    <section>
      <h2 className="section-title">Customers</h2>
      <div className="toolbar"><input placeholder="Search name / mobile / email" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></div>
      {customers.length === 0 && <p className="muted">No registered customers yet.</p>}
      {customers.map((c) => (
        <div key={c.id} className="list-row">
          <div className="grow"><strong>{c.name || 'Customer'}</strong>
            <p className="muted"><span className="notranslate" translate="no">{c.mobile}</span>{c.email ? ` · ${c.email}` : ''} · {(c.addresses || []).length} saved address(es)</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => loginAs(c)}>Login as Customer</button>
          <button className="btn btn-outline btn-sm" onClick={() => resetPassword(c)}>Reset Password</button>
          <button className="btn btn-outline btn-sm" onClick={() => editCustomer(c)}>Edit</button>
        </div>
      ))}
    </section>
  );
}

function Sales() {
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

function AdminRatings() {
  const { showToast } = useStore();
  const [ratings, setRatings] = useState([]);
  const load = () => api('/api/admin/ratings?limit=100').then((d) => setRatings(d.ratings)).catch((e) => alert(e.message));
  useEffect(() => { load(); }, []);
  return (
    <section>
      <h2 className="section-title">Website Ratings</h2>
      {ratings.length === 0 && <p className="muted">No ratings yet.</p>}
      {ratings.map((r) => (
        <div key={r._id} className="list-row">
          <div className="grow"><Stars value={r.stars} size={16} /> <strong>{r.name}</strong>
            <span className="muted"> · {new Date(r.createdAt).toLocaleString('en-IN')}</span>
            {r.comment && <p>{r.comment}</p>}</div>
          <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm('Delete this rating/comment?')) { await api(`/api/admin/ratings/${r._id}`, { method: 'DELETE' }); showToast('Rating deleted'); load(); } }}>Delete</button>
        </div>
      ))}
    </section>
  );
}

// ---- Image Library: upload many photos once with names, then type the
// name in the product photo link field instead of uploading again. ----
function MediaImages() {
  const { showToast } = useStore();
  const [images, setImages] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState([]); // {id,file,preview,name,status,error}
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback((pg = 1, append = false) => {
    const qs = new URLSearchParams({ page: pg, limit: 60, ...(search.trim() ? { search: search.trim() } : {}) });
    api(`/api/admin/media-images?${qs}`)
      .then((d) => { setImages((prev) => (append ? [...prev, ...d.images] : d.images)); setTotal(d.total); setPage(pg); })
      .catch((e) => setError(e.message));
  }, [search]);
  useEffect(() => { const t = setTimeout(() => load(1), 300); return () => clearTimeout(t); }, [load]);

  function addFiles(fileList) {
    const items = [...fileList].map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      name: file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9 _-]/g, '-').trim() || 'image',
      status: '', error: ''
    }));
    setPending((prev) => [...prev, ...items]);
  }
  const setItem = (id, patch) => setPending((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  async function uploadAll() {
    setUploading(true);
    for (const item of pending) {
      if (item.status === 'done') continue;
      if (!item.name.trim()) { setItem(item.id, { error: 'Give this image a name first' }); continue; }
      setItem(item.id, { status: 'uploading', error: '' });
      try {
        const url = await uploadImage(await compressImage(item.file));
        const storage = url.includes('cloudinary.com') ? 'cloudinary' : 'mongodb';
        await api('/api/admin/media-images', { method: 'POST', body: { name: item.name.trim(), url, storage } });
        setItem(item.id, { status: 'done' });
      } catch (err) {
        setItem(item.id, { status: 'error', error: err.message });
      }
    }
    setUploading(false);
    load(1);
    showToast('Image upload finished — check any red errors');
  }

  async function rename(img) {
    const name = window.prompt('New name for this image:', img.name);
    if (!name || name.trim() === img.name) return;
    try { await api(`/api/admin/media-images/${img._id}`, { method: 'PUT', body: { name: name.trim() } }); showToast('Renamed'); load(1); }
    catch (e) { alert(e.message); }
  }
  async function remove(img) {
    if (!window.confirm(`Delete image name "${img.name}"? Products already using this photo will keep showing it.`)) return;
    try { await api(`/api/admin/media-images/${img._id}`, { method: 'DELETE' }); showToast('Deleted'); load(1); }
    catch (e) { alert(e.message); }
  }
  async function copyName(img) {
    try { await navigator.clipboard.writeText(img.name); showToast(`Copied: ${img.name}`); }
    catch { window.prompt('Copy this image name:', img.name); }
  }

  return (
    <section>
      <h2 className="section-title">Images ({total})</h2>
      <p className="muted">Upload photos here once and give each a name, like <strong>philips-bulb-9w</strong>.
        Then in Add Product, in the photo link box, just type that name — no need to upload again.</p>
      {error && <p className="alert alert-error">{error}</p>}

      <div className="mi-upload-row">
        <label className="btn btn-primary btn-sm">+ Select Images
          <input type="file" accept="image/*" multiple hidden
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} autoComplete="off" />
        </label>
        <label className="btn btn-outline btn-sm">📷 Take Photo
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} autoComplete="off" />
        </label>
        {pending.length > 0 && (
          <button type="button" className="btn btn-success btn-sm" disabled={uploading} onClick={uploadAll}>
            {uploading ? 'Uploading…' : `Upload All (${pending.filter((x) => x.status !== 'done').length})`}
          </button>
        )}
      </div>

      {pending.length > 0 && (
        <div className="mi-pending">
          {pending.map((item) => (
            <div key={item.id} className="mi-pending-row">
              <img src={item.preview} alt="" />
              <div className="grow">
                <input value={item.name} disabled={item.status === 'done' || uploading}
                  onChange={(e) => setItem(item.id, { name: e.target.value, error: '' })}
                  placeholder="Image name, e.g. philips-bulb-9w"
                  autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
                {item.status === 'uploading' && <small className="muted">Uploading…</small>}
                {item.status === 'done' && <small className="mi-ok">✓ Saved</small>}
                {item.error && <small className="mi-err">{item.error}</small>}
              </div>
              {item.status !== 'done' && !uploading && (
                <button type="button" className="btn btn-ghost btn-sm"
                  onClick={() => setPending((prev) => prev.filter((x) => x.id !== item.id))}>×</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="toolbar">
        <input placeholder="Search image by name" value={search} onChange={(e) => setSearch(e.target.value)}
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
      </div>
      {images.length === 0 && <p className="muted">No images yet. Select images above, give names, Upload All.</p>}
      <div className="mi-grid">
        {images.map((img) => (
          <div key={img._id} className="mi-card">
            <img src={img.url} alt={img.name} loading="lazy" />
            <strong className="notranslate" translate="no">{img.name}</strong>
            <div className="mi-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => copyName(img)}>Copy Name</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => rename(img)}>Rename</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(img)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {images.length < total && (
        <button type="button" className="btn btn-outline btn-sm mi-more" onClick={() => load(page + 1, true)}>Load more</button>
      )}
    </section>
  );
}
