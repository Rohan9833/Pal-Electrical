import React, { useState, useEffect, useRef, useCallback } from 'react';
import { parseCsv } from './utils/adminUtils';
import { AdminProductSkeletonRows } from '../components/skeletons/Skeletons';
import { useStore } from '../context/StoreContext';
import { api, inr, compressImage, uploadImage } from '../services/api';

const emptyItem = () => ({
  variantOf: '', name: '', description: '', category: '', subcategory: '', brand: '',
  images: [], featured: false, hidden: false,
  variantLabel: '', price: '', mrp: '', attributes: []
});

const ADMIN_PAGE_SIZE = 10; // never fetch all products at once

export function Products() {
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
