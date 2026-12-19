import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function LoginPage() {
  const { login, showToast } = useStore();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', mobile: '', password: '' });
  const [error, setError] = useState('');
  const googleRef = useRef(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId) return;
    const init = () => {
      if (!window.google?.accounts?.id || !googleRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          try {
            const d = await api('/api/auth/google', { method: 'POST', body: { credential: resp.credential } });
            login(d.token, d.user); showToast('Logged in with Google');
            navigate(d.user.role === 'admin' ? '/admin' : '/account');
          } catch (e) { setError(e.message); }
        }
      });
      window.google.accounts.id.renderButton(googleRef.current, { theme: 'outline', size: 'large', width: 300 });
    };
    if (window.google?.accounts?.id) init();
    else {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.onload = init; document.body.appendChild(s);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleClientId]);

  async function submit(e) {
    e.preventDefault(); setError('');
    try {
      const d = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body: form });
      login(d.token, d.user); showToast(mode === 'login' ? 'Welcome back' : 'Account created');
      navigate(d.user.role === 'admin' ? '/admin' : '/account');
    } catch (err) { setError(err.message); }
  }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <main className="container narrow">
      <h1 className="page-title">{mode === 'login' ? 'Login' : 'Create Account'}</h1>
      <p className="muted">Login is optional — you can order as guest also. Logged-in customers get saved address &amp; details.</p>
      {googleClientId && <><div ref={googleRef} className="google-btn" /><p className="center muted">— or with mobile number —</p></>}
      <form onSubmit={submit} className="form" autoComplete="off">
        {mode === 'register' && <label>Full Name<input value={form.name} onChange={set('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>}
        <label>Mobile Number<input required value={form.mobile} onChange={set('mobile')} inputMode="numeric" maxLength="10" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-mobile" data-lpignore="true" data-form-type="other" /></label>
        <label>Password<input required type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'off' : 'new-password'} name="pal-password" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-lpignore="true" data-form-type="other" /></label>
        {error && <p className="alert alert-error">{error}</p>}
        <button className="btn btn-primary btn-lg">{mode === 'login' ? 'Login' : 'Register'}</button>
      </form>
      <p className="center">
        {mode === 'login'
          ? <>New customer? <button className="link-btn" onClick={() => setMode('register')}>Create account</button></>
          : <>Already registered? <button className="link-btn" onClick={() => setMode('login')}>Login</button></>}
      </p>
    </main>
  );
}
