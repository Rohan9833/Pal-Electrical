import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, compressSquareImage, inr, uploadImage } from './api';
import { useStore } from './store';
import { LanguageLine, Stars } from './components';

const TABS = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['requests', 'Requests'],
  ['products', 'Products'], ['categories', 'Categories'], ['brands', 'Brands'],
  ['banners', 'Banners'], ['customers', 'Customers'], ['sales', 'Sales'], ['ratings', 'Ratings']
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
      {section === 'categories' && <Categories />}
      {section === 'brands' && <SimpleCrud title="Brands" path="brands" fields={[['name', 'Brand name']]} />}
      {section === 'banners' && <Banners />}
      {section === 'customers' && <Customers />}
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
        <input placeholder="Search name / mobile / order id" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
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

const emptyVariant = () => ({ label: '', price: '', mrp: '', image: '', attributes: [{ key: '', value: '' }] });
const emptyProduct = () => ({ name: '', description: '', category: '', subcategory: '', brand: '', images: [''], featured: false, hidden: false, variants: [emptyVariant()] });

function Products() {
  const { showToast } = useStore();
  const [products, setProducts] = useState([]); const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyProduct()); const [editingId, setEditingId] = useState(null);
  const [categories, setCategories] = useState([]); const [brands, setBrands] = useState([]);
  const [bulkPercent, setBulkPercent] = useState(''); const [bulkCategory, setBulkCategory] = useState('');
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(''); const [showPreview, setShowPreview] = useState(true);

  const load = useCallback(() => {
    api(`/api/admin/products?limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`)
      .then((d) => setProducts(d.products)).catch((e) => setError(e.message));
  }, [search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
    api('/api/brands').then((d) => setBrands(d.brands)).catch(() => {});
  }, []);

  const subcategories = categories.find((c) => c._id === form.category)?.subcategories || [];
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setVariant = (i, k, v) => setForm((f) => ({ ...f, variants: f.variants.map((x, idx) => (idx === i ? { ...x, [k]: v } : x)) }));
  const setAttr = (vi, ai, k, v) => setForm((f) => ({
    ...f, variants: f.variants.map((x, idx) => idx === vi
      ? { ...x, attributes: x.attributes.map((a, j) => (j === ai ? { ...a, [k]: v } : a)) } : x)
  }));

  const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  async function save(e) {
    e.preventDefault(); setError('');
    if (!form.category) { setError('Step 1: please select a category.'); scrollToId('pf-category'); return; }
    if (!form.name.trim()) { setError('Step 3: please enter the product name.'); scrollToId('pf-details'); return; }
    const badVariant = form.variants.findIndex((v) => !v.label.trim() || v.price === '' || Number(v.price) < 0);
    if (badVariant >= 0) { setError(`Variant ${badVariant + 1}: label and price are required.`); scrollToId('pf-variants'); return; }
    const body = { ...form, images: form.images.filter(Boolean) };
    setSaving(true);
    try {
      if (editingId) await api(`/api/admin/products/${editingId}`, { method: 'PUT', body });
      else await api('/api/admin/products', { method: 'POST', body });
      showToast(editingId ? 'Product updated' : 'Product added');
      setForm(emptyProduct()); setEditingId(null); load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  const copyVariant = (v) => ({ label: v.label, price: v.price, mrp: v.mrp, image: v.image, attributes: v.attributes.map((a) => ({ ...a })) });
  const addVariantCopy = () => setForm((f) => ({ ...f, variants: [...f.variants, copyVariant(f.variants[f.variants.length - 1] || emptyVariant())] }));
  const duplicateVariant = (vi) => setForm((f) => ({ ...f, variants: [...f.variants.slice(0, vi + 1), copyVariant(f.variants[vi]), ...f.variants.slice(vi + 1)] }));
  function edit(p) {
    setEditingId(p._id);
    setForm({
      name: p.name, description: p.description || '', category: p.category || '', subcategory: p.subcategory || '',
      brand: p.brand || '', images: p.images?.length ? p.images : [''], featured: !!p.featured, hidden: !!p.hidden,
      variants: (p.variants || []).map((v) => ({ _id: v._id, label: v.label, price: v.price, mrp: v.mrp ?? '', image: v.image || '', attributes: v.attributes?.length ? v.attributes : [{ key: '', value: '' }] }))
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function handleUpload(file, target) {
    try {
      const compressed = await compressSquareImage(file);
      const url = await uploadImage(compressed);
      if (target === 'product') setForm((f) => ({ ...f, images: [...f.images.filter(Boolean), url] }));
      else setVariant(target, 'image', url);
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
    const csv = 'name,description,category,subcategory,brand,images,featured,variantLabel,variantAttributes,price,mrp\nLED Bulb,Energy saving LED bulb,Electricals,Lighting,Philips,https://placehold.co/600x600/png?text=LED+Bulb,yes,9W,Watt=9W;Brand=Philips,99,149\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'products-template.csv'; a.click();
  }
  async function importCsv(file) {
    const text = await file.text();
    const rows = parseCsv(text);
    try {
      const d = await api('/api/admin/products/bulk-import', { method: 'POST', body: { rows } });
      alert(`Imported ${d.created} products.${d.errors?.length ? '\nErrors:\n' + d.errors.join('\n') : ''}`);
      load();
    } catch (err) { alert(err.message); }
  }

  const photos = form.images.filter(Boolean);
  const catName = categories.find((c) => c._id === form.category)?.name || '';
  const subName = subcategories.find((c) => c._id === form.subcategory)?.name || '';
  const firstVariant = form.variants[0] || emptyVariant();
  const previewImg = firstVariant.image || photos[0] || '';
  const discount = (v) => (Number(v.mrp) > Number(v.price) && Number(v.price) > 0 ? Math.round((1 - Number(v.price) / Number(v.mrp)) * 100) : 0);
  const steps = [
    { n: 1, label: 'Category', done: !!form.category, sub: catName, target: 'pf-category' },
    { n: 2, label: 'Brand', done: !!form.brand.trim(), sub: form.brand, target: 'pf-brand' },
    { n: 3, label: 'Product Info', done: !!form.name.trim() && form.variants.every((v) => v.label.trim() && v.price !== ''), sub: form.name, target: 'pf-details' }
  ];
  const ATTR_SUGGESTIONS = ['Watt', 'Size', 'Material', 'Brand', 'Colour', 'Length', 'Rating', 'Pack Of'];

  return (
    <section className="pf-wrap">
      <h2 className="section-title">{editingId ? 'Edit Product' : 'Add Product'}</h2>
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

      <form onSubmit={save} noValidate className="pf-layout">
        <div className="pf-main">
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
            <div id="pf-brand">
              <p className="pf-label">2. Brand</p>
              <div className="pf-chips">
                {brands.map((b) => (
                  <button type="button" key={b._id} className={`pf-chip pf-chip-sm notranslate ${form.brand === b.name ? 'on' : ''}`} translate="no"
                    onClick={() => set('brand', form.brand === b.name ? '' : b.name)}>{b.name}</button>
                ))}
              </div>
              <input className="pf-input" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Or type a new brand name…" />
            </div>
          </section>

          <section className="pf-card" id="pf-details">
            <header className="pf-card-head"><h3>3. Product Details</h3>{form.name.trim() && <span className="pf-done">✓</span>}</header>
            <label className="pf-field">Product Name *
              <input className="pf-input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. LED Bulb" /></label>
            <label className="pf-field">Description
              <textarea className="pf-input" value={form.description} onChange={(e) => set('description', e.target.value)} rows="3" placeholder="e.g. Energy saving LED bulb, bright white light, 1 year warranty." /></label>
            <div className="pf-toggles">
              <label className="pf-toggle"><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} /><span>Featured / Best Seller</span></label>
              <label className="pf-toggle"><input type="checkbox" checked={form.hidden} onChange={(e) => set('hidden', e.target.checked)} /><span>Hidden from website</span></label>
            </div>
          </section>

          <section className="pf-card" id="pf-photos">
            <header className="pf-card-head"><h3>Product Photos ({photos.length})</h3>{photos.length > 0 && <span className="pf-done">✓</span>}</header>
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
                <span className="pf-plus">+</span><span>Upload Photo</span>
                <input type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files[0]) handleUpload(e.target.files[0], 'product'); e.target.value = ''; }} />
              </label>
            </div>
            <p className="muted pf-hint">First photo is the main photo. Photos auto square-crop + compress.</p>
            <details className="pf-url">
              <summary>Paste photo URL instead</summary>
              <div className="pf-url-row">
                <input className="pf-input" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://…" />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { if (photoUrl.trim()) { set('images', [...photos, photoUrl.trim()]); setPhotoUrl(''); } }}>Add</button>
              </div>
            </details>
          </section>

          <section className="pf-card" id="pf-variants">
            <header className="pf-card-head"><h3>Variants &amp; Price ({form.variants.length})</h3>
              <span className="muted pf-hint">Each variant = own price, own card</span></header>
            {form.variants.map((v, vi) => (
              <div key={vi} className="pf-variant">
                <div className="pf-variant-head">
                  <strong>Variant {vi + 1}{v.label ? ` — ${v.label}` : ''}</strong>
                  <span className="pf-variant-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicateVariant(vi)}>Duplicate</button>
                    {form.variants.length > 1 && <button type="button" className="btn btn-ghost btn-sm pf-remove" onClick={() => set('variants', form.variants.filter((_, j) => j !== vi))}>Remove</button>}
                  </span>
                </div>
                <div className="pf-variant-grid">
                  <label className="pf-variant-photo" title="Tap to upload variant photo">
                    {v.image ? <img src={v.image} alt={v.label || `Variant ${vi + 1}`} /> : <span className="pf-plus">+</span>}
                    <span className="pf-variant-photo-label">{v.image ? 'Change' : 'Photo'}</span>
                    <input type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files[0]) handleUpload(e.target.files[0], vi); e.target.value = ''; }} />
                  </label>
                  <div className="pf-variant-fields">
                    <label className="pf-field">Variant Name *
                      <input className="pf-input" value={v.label} onChange={(e) => setVariant(vi, 'label', e.target.value)} placeholder="e.g. 9W Philips" /></label>
                    <div className="pf-price-row">
                      <label className="pf-field">Price ₹ *
                        <input className="pf-input" type="number" inputMode="decimal" min="0" value={v.price} onChange={(e) => setVariant(vi, 'price', e.target.value)} placeholder="99" /></label>
                      <label className="pf-field">MRP ₹ <small>(optional)</small>
                        <input className="pf-input" type="number" inputMode="decimal" min="0" value={v.mrp} onChange={(e) => setVariant(vi, 'mrp', e.target.value)} placeholder="149" /></label>
                      {discount(v) > 0 && <span className="pf-off">{discount(v)}% OFF</span>}
                    </div>
                  </div>
                </div>
                <p className="pf-label">Details for this variant</p>
                <div className="pf-attrs">
                  {v.attributes.map((a, ai) => (
                    <div key={ai} className="pf-attr">
                      <input className="pf-input pf-attr-key" placeholder="Field" value={a.key} onChange={(e) => setAttr(vi, ai, 'key', e.target.value)} />
                      <span className="pf-attr-colon">:</span>
                      <input className="pf-input" placeholder="Value" value={a.value} onChange={(e) => setAttr(vi, ai, 'value', e.target.value)} />
                      <button type="button" className="pf-attr-x" aria-label="Remove field" onClick={() => setVariant(vi, 'attributes', v.attributes.filter((_, j) => j !== ai))}>×</button>
                    </div>
                  ))}
                </div>
                <div className="pf-chips pf-suggest">
                  {ATTR_SUGGESTIONS.filter((k) => !v.attributes.some((a) => a.key.toLowerCase() === k.toLowerCase())).map((k) => (
                    <button type="button" key={k} className="pf-chip pf-chip-sm pf-chip-dashed"
                      onClick={() => setVariant(vi, 'attributes', [...v.attributes.filter((a) => a.key || a.value), { key: k, value: '' }])}>+ {k}</button>
                  ))}
                  <button type="button" className="pf-chip pf-chip-sm pf-chip-dashed"
                    onClick={() => setVariant(vi, 'attributes', [...v.attributes, { key: '', value: '' }])}>+ Custom field</button>
                </div>
                <details className="pf-url">
                  <summary>Paste variant photo URL instead</summary>
                  <input className="pf-input" value={v.image} onChange={(e) => setVariant(vi, 'image', e.target.value)} placeholder="https://… (optional)" />
                </details>
              </div>
            ))}
            <button type="button" className="btn btn-outline pf-add-variant" onClick={addVariantCopy}>+ Add Variant (copies last one)</button>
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
                <span className="card-variant">{firstVariant.label || 'Variant name'}{catName ? ` · ${catName}` : ''}</span>
                <span className="price notranslate" translate="no">
                  <strong>{firstVariant.price !== '' ? inr(Number(firstVariant.price)) : '₹ —'}</strong>
                  {discount(firstVariant) > 0 && <><s>{inr(Number(firstVariant.mrp))}</s><em>{discount(firstVariant)}% off</em></>}
                </span>
                {firstVariant.attributes.filter((a) => a.key && a.value).length > 0 && (
                  <span className="pf-preview-attrs notranslate" translate="no">
                    {firstVariant.attributes.filter((a) => a.key && a.value).map((a) => `${a.key}: ${a.value}`).join(' · ')}
                  </span>
                )}
                {form.hidden && <span className="tag">Hidden from website</span>}
              </div>
            </div>
          )}
        </aside>

        <div className="pf-actionbar">
          {editingId && <button type="button" className="btn btn-ghost" onClick={() => { setForm(emptyProduct()); setEditingId(null); setError(''); }}>Cancel Edit</button>}
          <button type="submit" className="btn btn-primary pf-save" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>

      <div className="admin-tools">
        <h3>Bulk Tools</h3>
        <div className="toolbar">
          <button className="btn btn-outline btn-sm" onClick={downloadTemplate}>Download CSV Template</button>
          <label className="file-label inline">Import CSV (Excel template saved as CSV)
            <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} /></label>
        </div>
        <div className="toolbar">
          <input type="number" placeholder="Percent e.g. 5 or -5" value={bulkPercent} onChange={(e) => setBulkPercent(e.target.value)} />
          <select value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
          </select>
          <button className="btn btn-outline btn-sm" onClick={bulkPrice}>Bulk Price Change %</button>
        </div>
      </div>

      <h2 className="section-title">All Products</h2>
      <div className="toolbar"><input placeholder="Search products in admin..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      {products.map((p) => (
        <div key={p._id} className="list-row">
          <img className="thumb" src={(p.images || [])[0] || 'https://placehold.co/100x100/png?text=Item'} alt={p.name} />
          <div className="grow">
            <strong>{p.name}</strong> {p.hidden && <span className="tag">Hidden</span>} {p.featured && <span className="tag">Featured</span>}
            <p className="muted">{p.categoryName} / {p.subcategoryName} · {p.brand} · {p.variants.length} variant(s) · from <span className="notranslate" translate="no">{inr(Math.min(...p.variants.map((v) => v.price)))}</span></p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => edit(p)}>Edit</button>
          <button className="btn btn-outline btn-sm" onClick={async () => { await api(`/api/admin/products/${p._id}/duplicate`, { method: 'POST' }); showToast('Product duplicated'); load(); }}>Duplicate</button>
          <button className="btn btn-outline btn-sm" onClick={async () => {
            const body = { ...p, category: p.category, subcategory: p.subcategory, hidden: !p.hidden };
            await api(`/api/admin/products/${p._id}`, { method: 'PUT', body }); load();
          }}>{p.hidden ? 'Show' : 'Hide'}</button>
          <button className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm(`Delete ${p.name}?`)) { await api(`/api/admin/products/${p._id}`, { method: 'DELETE' }); load(); } }}>Delete</button>
        </div>
      ))}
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
      <form onSubmit={save} className="form admin-form">
        <label>Name<input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Lighting" /></label>
        <label>Parent Category (leave empty for main category)
          <select value={form.parent} onChange={(e) => setForm((f) => ({ ...f, parent: e.target.value }))}>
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
      <form onSubmit={save} className="form admin-form">
        {fields.map(([k, label]) => <label key={k}>{label}<input required value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} /></label>)}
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
      const toUpload = isVideo ? file : await compressSquareImage(file, 1200);
      const url = await uploadImage(toUpload);
      set('mediaUrl', url); set('mediaType', isVideo ? 'video' : 'image');
      showToast('Banner media uploaded');
    } catch (err) { alert(err.message); }
  }
  const toLocal = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
  return (
    <section>
      <h2 className="section-title">Homepage Banners (optional, multiple allowed)</h2>
      <form onSubmit={save} className="form admin-form">
        <label>Banner Title (shown on banner + detail page)<input required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Diwali Scheme" /></label>
        <label>Detail Page Paragraph<textarea value={form.paragraph} onChange={(e) => set('paragraph', e.target.value)} rows="4" placeholder="Full scheme details shown when customer clicks the banner..." /></label>
        <label>Image / Video URL<input required value={form.mediaUrl} onChange={(e) => set('mediaUrl', e.target.value)} placeholder="https://..." /></label>
        <label className="file-label">Or upload banner image/video<input type="file" accept="image/*,video/*" onChange={(e) => e.target.files[0] && uploadBanner(e.target.files[0])} /></label>
        <div className="form-grid">
          <label>Type<select value={form.mediaType} onChange={(e) => set('mediaType', e.target.value)}><option value="image">Image</option><option value="video">Video</option></select></label>
          <label>Start Date/Time<input type="datetime-local" value={form.startAt} onChange={(e) => set('startAt', e.target.value)} /></label>
          <label>End Date/Time<input type="datetime-local" value={form.endAt} onChange={(e) => set('endAt', e.target.value)} /></label>
          <label>Sort Order<input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></label>
        </div>
        <div className="check-row">
          <label><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Active</label>
          <label><input type="checkbox" checked={form.manuallyEnded} onChange={(e) => set('manuallyEnded', e.target.checked)} /> Manually ended</label>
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
      <div className="toolbar"><input placeholder="Search name / mobile / email" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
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
        {range === 'custom' && <><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></>}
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
