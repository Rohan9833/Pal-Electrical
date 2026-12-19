import React, { useState, useEffect } from 'react';
import { Stars } from '../components/common/Stars';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function AdminRatings() {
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
