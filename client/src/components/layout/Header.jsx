import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo, Icon, icons } from '../common/Logo';
import { LanguageLine } from './LanguageLine';
import { useStore } from '../../context/StoreContext';
import { api, SHOP } from '../../services/api';

export function Header() {
  const { cartCount, user, impersonating, stopImpersonation } = useStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [categories, setCategories] = useState([]);
  const debounceRef = useRef(null);

  useEffect(() => { api('/api/categories').then((d) => setCategories(d.categories)).catch(() => {}); }, []);

  function onSearchChange(value) {
    setQuery(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => { // debounce: don't hit server on every letter
      if (value.trim().length < 2) { setSuggestions([]); return; }
      try { const d = await api(`/api/search/suggestions?q=${encodeURIComponent(value.trim())}`); setSuggestions((d.suggestions || []).filter((s) => s && s.slug)); }
      catch { setSuggestions([]); }
    }, 300);
  }
  function submitSearch(e) {
    e.preventDefault(); setSuggestions([]);
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  }
  function voiceSearch() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Voice search is not supported in this browser. Please type to search.'); return; }
    const rec = new SR();
    rec.lang = localStorage.getItem('pal-lang') === 'hi' ? 'hi-IN' : localStorage.getItem('pal-lang') === 'mr' ? 'mr-IN' : 'en-IN';
    rec.onresult = (e) => { const text = e.results[0][0].transcript; setQuery(text); navigate(`/search?q=${encodeURIComponent(text)}`); };
    rec.start();
  }

  return (
    <>
      {impersonating && (
        <div className="impersonation-bar">
          You are viewing as customer: <strong>{impersonating.name || impersonating.mobile}</strong>
          <button onClick={() => { stopImpersonation(); navigate('/admin/customers'); }}>Exit to Admin</button>
        </div>
      )}
      <header className="header">
        <button className="icon-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Icon d={icons.menu} /></button>
        <Link to="/" className="brand"><Logo size={38} /><span className="brand-name notranslate" translate="no">Pal Electrical</span></Link>
        <form className="search-box" onSubmit={submitSearch} role="search" autoComplete="off">
          <input value={query} onChange={(e) => onSearchChange(e.target.value)} placeholder="Search bulb, pipe, wire, tap..." aria-label="Search products" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <button type="button" className="icon-btn" aria-label="Voice search" onClick={voiceSearch}><Icon d={icons.mic} size={19} /></button>
          <button type="submit" className="icon-btn" aria-label="Search"><Icon d={icons.search} size={19} /></button>
          {suggestions.length > 0 && (
            <ul className="suggestions">
              {suggestions.filter((s) => s && s.slug).map((s) => (
                <li key={s.slug + s.label}><button type="button" onClick={() => { setSuggestions([]); navigate(`/product/${s.slug}`); }}>{s.label}</button></li>
              ))}
            </ul>
          )}
        </form>
        <Link to="/cart" className="icon-btn cart-btn" aria-label="Cart">
          <Icon d={icons.cart} />
          {cartCount > 0 && <span className="cart-badge notranslate" translate="no">{cartCount}</span>}
        </Link>
      </header>
      <LanguageLine />
      {menuOpen && (
        <div className="drawer-overlay" onClick={() => setMenuOpen(false)}>
          <nav className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Menu">
            <div className="drawer-head"><Logo size={36} /><strong className="notranslate" translate="no">Pal Electrical</strong>
              <button className="icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}><Icon d={icons.x} /></button></div>
            {categories.map((c) => (
              <div key={c._id} className="drawer-cat">
                <Link to={`/category/${c.slug}`} onClick={() => setMenuOpen(false)}>{c.name}</Link>
                {(c.subcategories || []).map((s) => (
                  <Link key={s._id} className="drawer-sub" to={`/category/${c.slug}?subcategory=${encodeURIComponent(s.name)}`} onClick={() => setMenuOpen(false)}>{s.name}</Link>
                ))}
              </div>
            ))}
            <hr />
            <Link to={user ? '/account' : '/login'} onClick={() => setMenuOpen(false)}>{user ? `My Account (${user.name || user.mobile})` : 'Login / Register'}</Link>
            <Link to="/account" onClick={() => setMenuOpen(false)}>My Orders</Link>
            <Link to="/cart" onClick={() => setMenuOpen(false)}>My Cart</Link>
            <button className="drawer-link" onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event('pal-show-language')); }}>Change Language (English / हिन्दी / मराठी)</button>
            <a href={`tel:+91${SHOP.phones[0]}`}>Call for Service / Repair: <span className="notranslate" translate="no">{SHOP.phones[0]}</span></a>
            <a href={`https://wa.me/91${SHOP.phones[0]}`} target="_blank" rel="noreferrer">WhatsApp Us</a>
            <Link to="/ratings" onClick={() => setMenuOpen(false)}>Rate Our Website</Link>
            {user && user.role === 'admin' && !impersonating && <Link to="/admin" onClick={() => setMenuOpen(false)}>Admin Panel</Link>}
            <div className="drawer-shop">
              <p>{SHOP.address}</p><p>{SHOP.hours}</p>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
