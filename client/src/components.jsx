import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, inr, SHOP } from './api';
import { useStore } from './store';

// Logo per Rohan's description: circle + smaller inner circle like a border,
// letter P in centre, simple outline lightning bolt over the circle under the letter.
export function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Pal Electrical logo" className="notranslate" translate="no">
      <circle cx="50" cy="46" r="36" fill="#0b2a4a" stroke="#ffc400" strokeWidth="4" />
      <circle cx="50" cy="46" r="29" fill="none" stroke="#ffc400" strokeWidth="2" />
      <text x="50" y="55" fontFamily="Arial, sans-serif" fontSize="32" fontWeight="bold" fill="#fff" textAnchor="middle">P</text>
      <path d="M55 60 L43 82 L51 82 L45 97 L65 74 L56 74 L63 60 Z" fill="none" stroke="#ffc400" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const icons = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  cart: 'M6 6h15l-1.5 9h-12z M6 6L5 3H2 M9 20a1 1 0 100-2 1 1 0 000 2z M18 20a1 1 0 100-2 1 1 0 000 2z',
  search: 'M11 5a6 6 0 104.2 10.2L21 21 M11 5a6 6 0 016 6',
  mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3z M5 11a7 7 0 0014 0 M12 18v3',
  phone: 'M5 4h4l2 5-2.5 1.5a12 12 0 005 5L15 13l5 2v4a2 2 0 01-2 2A17 17 0 013 6a2 2 0 012-2z',
  x: 'M6 6l12 12M18 6L6 18',
  filter: 'M4 5h16M7 12h10M10 19h4',
  pin: 'M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z M12 12a2 2 0 100-4 2 2 0 000 4z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8z M4 21c0-4 3.5-6 8-6s8 2 8 6'
};

export function Price({ price, mrp, big }) {
  const off = mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <span className={`price notranslate ${big ? 'price-big' : ''}`} translate="no">
      <strong>{inr(price)}</strong>
      {off > 0 && <><s>{inr(mrp)}</s><em>{off}% off</em></>}
    </span>
  );
}

export function Stars({ value, onChange, size = 22 }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : undefined} aria-label={`${value} stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange && onChange(n)}
          className={n <= value ? 'star on' : 'star'} style={{ fontSize: size }} aria-label={`${n} star`}>★</button>
      ))}
    </span>
  );
}

export function ProductCard({ card }) {
  const { addToCart } = useStore();
  const navigate = useNavigate();
  const attrs = (card.variant.attributes || []).map((a) => a.value).join(' · ');
  return (
    <article className="card">
      <Link to={`/product/${card.slug}?variant=${card.variant._id}`} className="card-img">
        <img src={card.image || 'https://placehold.co/600x600/png?text=Pal+Electrical'} alt={card.name} loading="lazy" />
        {card.featured && <span className="badge">Best Seller</span>}
      </Link>
      <div className="card-body">
        {card.brand && <div className="card-brand notranslate" translate="no">{card.brand}</div>}
        <Link to={`/product/${card.slug}?variant=${card.variant._id}`} className="card-name">{card.name}</Link>
        <div className="card-variant notranslate" translate="no">{card.variant.label}{attrs ? ` · ${attrs}` : ''}</div>
        <Price price={card.variant.price} mrp={card.variant.mrp} />
        <div className="card-actions">
          <button className="btn btn-outline btn-sm" onClick={() => addToCart(card)}>Add to Cart</button>
          <button className="btn btn-primary btn-sm" onClick={() => { addToCart(card); navigate('/checkout'); }}>Buy</button>
        </div>
      </div>
    </article>
  );
}

// Skeleton loading placeholders. Sizes mirror the real card / product page /
// admin row so content swapping in causes no layout jump.
const SkLine = ({ w = '100%', h = 14, style }) => (
  <span className="sk sk-line" style={{ width: w, height: h, ...style }} />
);

export function SkeletonCard() {
  return (
    <article className="card skeleton-card" aria-hidden="true">
      <div className="card-img sk" />
      <div className="card-body">
        <SkLine w="42%" h={12} />
        <SkLine w="92%" h={16} />
        <SkLine w="68%" h={16} />
        <SkLine w="55%" h={13} />
        <SkLine w="48%" h={18} style={{ marginTop: 2 }} />
        <div className="card-actions">
          <span className="sk sk-btn" />
          <span className="sk sk-btn" />
        </div>
      </div>
    </article>
  );
}

export function SkeletonCards({ count = 10 }) {
  return <>{Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}</>;
}

export function ProductDetailSkeleton() {
  return (
    <main className="container product-page" role="status" aria-label="Loading product">
      <p className="breadcrumb"><SkLine w="46%" h={14} /></p>
      <div className="product-main" aria-hidden="true">
        <div className="product-gallery"><div className="sk sk-hero" /></div>
        <div className="product-info sk-info">
          <SkLine w="30%" h={12} />
          <SkLine w="88%" h={26} />
          <SkLine w="62%" h={26} />
          <SkLine w="40%" h={16} />
          <SkLine w="45%" h={30} style={{ marginTop: 4 }} />
          <SkLine w="96%" h={14} />
          <SkLine w="82%" h={14} />
          <div className="qty-row"><SkLine w={150} h={36} /></div>
          <div className="product-actions">
            <span className="sk sk-action-btn" />
            <span className="sk sk-action-btn" />
            <span className="sk sk-action-btn" />
          </div>
        </div>
      </div>
    </main>
  );
}

export function AdminProductSkeletonRows({ count = 10 }) {
  return (
    <div role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="pf-product-block skeleton-row" aria-hidden="true">
          <div className="list-row">
            <span className="thumb sk" />
            <div className="grow sk-grow">
              <SkLine w="58%" h={15} />
              <SkLine w="42%" h={12} />
            </div>
            <span className="sk sk-admin-btn" />
            <span className="sk sk-admin-btn" />
          </div>
          <div className="pf-variant-rows">
            <div className="pf-variant-row">
              <span className="thumb pf-thumb-sm sk" />
              <div className="grow sk-grow">
                <SkLine w="46%" h={13} />
                <SkLine w="64%" h={11} />
              </div>
              <span className="sk sk-admin-btn" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function FilterBar({ filters, setFilters, brands, categories }) {
  const [open, setOpen] = useState(false);
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));
  return (
    <div className="filter-wrap">
      <button className="btn btn-outline btn-sm filter-btn" onClick={() => setOpen(!open)}>
        <Icon d={icons.filter} size={16} /> Filter / Sort
      </button>
      {open && (
        <div className="filter-panel">
          <label>Sort
            <select value={filters.sort} onChange={(e) => set('sort', e.target.value)} autoComplete="off">
              <option value="mixed">Mixed (recommended)</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
          <label>Category
            <select value={filters.category || ''} onChange={(e) => set('category', e.target.value)} autoComplete="off">
              <option value="">All categories</option>
              {(categories || []).map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          <label>Brand
            <select value={filters.brand || ''} onChange={(e) => set('brand', e.target.value)} className="notranslate" translate="no" autoComplete="off">
              <option value="">All brands</option>
              {(brands || []).map((b) => <option key={b._id} value={b.name}>{b.name}</option>)}
            </select>
          </label>
          <label>Min price<input type="number" min="0" value={filters.minPrice || ''} onChange={(e) => set('minPrice', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
          <label>Max price<input type="number" min="0" value={filters.maxPrice || ''} onChange={(e) => set('maxPrice', e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
          <button className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>Apply</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { setFilters({ sort: 'mixed', category: '', brand: '', minPrice: '', maxPrice: '', page: 1 }); setOpen(false); }}>Clear</button>
        </div>
      )}
    </div>
  );
}

// ---- Auto-translate (Google Translate widget, minimally styled) ----
let translateLoaded = false;
function loadGoogleTranslate() {
  if (translateLoaded || document.getElementById('google-translate-script')) return;
  translateLoaded = true;
  window.googleTranslateElementInit = () => {
    try {
      new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,hi,mr', autoDisplay: false }, 'google_translate_element');
    } catch { /* widget optional */ }
  };
  const s = document.createElement('script');
  s.id = 'google-translate-script';
  s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  document.body.appendChild(s);
}
export function setLanguage(lang) {
  localStorage.setItem('pal-lang', lang);
  localStorage.setItem('pal-lang-selected', '1');
  const value = lang === 'en' ? '/en/en' : `/en/${lang}`;
  document.cookie = `googtrans=${value}; path=/`;
  document.cookie = `googtrans=${value}; path=/; domain=${window.location.hostname}`;
  window.location.reload();
}

export function LanguageLine() {
  const [visible, setVisible] = useState(() => !localStorage.getItem('pal-lang-selected'));
  useEffect(() => {
    loadGoogleTranslate();
    const show = () => setVisible(true);
    window.addEventListener('pal-show-language', show);
    return () => window.removeEventListener('pal-show-language', show);
  }, []);
  if (!visible) return <div id="google_translate_element" className="gt-hidden" aria-hidden="true" />;
  return (
    <div className="language-line notranslate" translate="no">
      <div id="google_translate_element" className="gt-hidden" aria-hidden="true" />
      <span>Language:</span>
      <button onClick={() => setLanguage('en')}>English</button>
      <button onClick={() => setLanguage('hi')}>हिन्दी</button>
      <button onClick={() => setLanguage('mr')}>मराठी</button>
      <button className="lang-close" aria-label="Close language selector" onClick={() => { localStorage.setItem('pal-lang-selected', '1'); setVisible(false); }}>×</button>
    </div>
  );
}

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

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <div className="footer-brand"><Logo size={34} /><strong className="notranslate" translate="no">{SHOP.name}</strong></div>
          <p>{SHOP.address}</p>
          <p>{SHOP.hours}</p>
          <p><a href={`https://www.google.com/maps?q=${SHOP.lat},${SHOP.lng}`} target="_blank" rel="noreferrer">Get Directions</a></p>
        </div>
        <div>
          <h4>Call / WhatsApp</h4>
          {SHOP.phones.map((p) => <p key={p}><a href={`tel:+91${p}`} className="notranslate" translate="no">{p}</a>{' · '}<a href={`https://wa.me/91${p}`} target="_blank" rel="noreferrer">WhatsApp</a></p>)}
          <p>Same-day delivery in Andheri &amp; nearby. Payment and delivery fee are decided on call.</p>
        </div>
        <div>
          <h4>Services</h4>
          <p>Motor rewinding, house wiring and repair — just call us for any service.</p>
          <p><a href={`tel:+91${SHOP.phones[0]}`}>Call for Service / Repair</a></p>
        </div>
        <div>
          <h4>Shop</h4>
          <p><Link to="/category/electricals">Electricals</Link></p>
          <p><Link to="/category/plumbing">Plumbing</Link></p>
          <p><Link to="/category/hardware">Hardware</Link></p>
          <p><Link to="/cart">My Cart</Link></p>
          <p><Link to="/account">My Account</Link></p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} <span className="notranslate" translate="no">{SHOP.name}</span></span>
        <Link to="/ratings" className="rating-link">★ Rate our website</Link>
      </div>
    </footer>
  );
}

export function Pagination({ page, totalPages, setPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="pagination">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
      <span className="notranslate" translate="no">Page {page} of {totalPages}</span>
      <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next →</button>
    </div>
  );
}
