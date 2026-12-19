import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, compressImage, uploadImage, uploadBannerVideo } from '../services/api';

export function Banners() {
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
