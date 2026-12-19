import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../context/StoreContext';
import { api, compressImage, uploadImage } from '../services/api';

export function MediaImages() {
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
