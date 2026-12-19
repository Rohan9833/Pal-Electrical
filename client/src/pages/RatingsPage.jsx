import React, { useState, useEffect } from 'react';
import { Pagination } from '../components/common/Pagination';
import { Stars } from '../components/common/Stars';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function RatingsPage() {
  const { user, showToast } = useStore();
  const [data, setData] = useState({ ratings: [], average: 0, count: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ name: user?.name || '', stars: 5, comment: '' });
  const [error, setError] = useState('');

  const load = () => api(`/api/ratings?page=${page}&limit=20`).then((d) => setData({ ...d, totalPages: Math.max(1, Math.ceil(d.total / 20)) })).catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);

  async function submit(e) {
    e.preventDefault(); setError('');
    try { await api('/api/ratings', { method: 'POST', body: form }); showToast('Thank you for your rating'); setForm((f) => ({ ...f, comment: '' })); setPage(1); load(); }
    catch (err) { setError(err.message); }
  }
  return (
    <main className="container narrow">
      <h1 className="page-title">Rate Our Website</h1>
      <p className="center"><Stars value={Math.round(data.average)} size={28} /><br />
        <strong className="notranslate" translate="no">{data.average} / 5</strong> from <span className="notranslate" translate="no">{data.count}</span> ratings</p>
      <form onSubmit={submit} className="form" autoComplete="off">
        <label>Your Name<input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>
        <div className="center"><Stars value={form.stars} onChange={(n) => setForm((f) => ({ ...f, stars: n }))} size={34} /></div>
        <label>Comment (optional)<textarea value={form.comment} onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))} rows="3" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        {error && <p className="alert alert-error">{error}</p>}
        <button className="btn btn-primary btn-lg">Submit Rating</button>
      </form>
      <h2 className="section-title">Customer Ratings</h2>
      {data.ratings.map((r) => (
        <div key={r._id} className="list-row"><div>
          <Stars value={r.stars} size={16} /> <strong>{r.name}</strong>
          <span className="muted"> · {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
          {r.comment && <p>{r.comment}</p>}
        </div></div>
      ))}
      <Pagination page={page} totalPages={data.totalPages} setPage={setPage} />
    </main>
  );
}
