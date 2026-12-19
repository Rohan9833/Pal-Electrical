import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { api, inr, compressImage, uploadImage } from '../services/api';

const emptyVariant = () => ({
  label: '', brand: '', description: '', price: '', mrp: '',
  images: [], featured: false, hidden: false, attributes: []
});

// Admin > Variants: pick a product, add unlimited variants. Each variant can
// differ fully — name, brand, price/MRP, colour/details, description, photos.
export function Variants() {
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
