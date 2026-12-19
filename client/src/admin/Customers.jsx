import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function Customers() {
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
