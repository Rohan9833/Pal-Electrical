import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function Categories() {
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
