import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function SimpleCrud({ title, path, fields }) {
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
