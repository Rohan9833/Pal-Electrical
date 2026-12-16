import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, inr, reverseGeocode, SHOP } from './api';
import { useStore } from './store';
import { FilterBar, Pagination, Price, ProductCard, ProductDetailSkeleton, SkeletonCards, Stars } from './components';

const PRIORITY_AREAS = ['Andheri East', 'Andheri West', 'Jogeshwari', 'Vile Parle', 'Powai', 'Marol', 'Sakinaka'];

// Horizontal swipe via pointer events (touch + mouse drag). Only counts as a
// swipe past ~40px and more horizontal than vertical, so taps still click and
// vertical page scroll still works (pair with touch-action: pan-y in CSS).
// consumeSwiped() lets the click handler ignore the click that follows a swipe.
function useSwipe(onPrev, onNext) {
  const start = useRef(null);
  const swiped = useRef(false);
  const handlers = {
    onPointerDown: (e) => { start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; },
    onPointerUp: (e) => {
      const s = start.current; start.current = null;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x; const dy = e.clientY - s.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped.current = true;
        if (dx < 0) onNext(); else onPrev();
      }
    },
    onPointerCancel: () => { start.current = null; },
  };
  const consumeSwiped = () => { const v = swiped.current; swiped.current = false; return v; };
  return { handlers, consumeSwiped };
}

function useCatalogMeta() {
  const [brands, setBrands] = useState([]); const [categories, setCategories] = useState([]);
  useEffect(() => {
    api('/api/brands').then((d) => setBrands(d.brands)).catch(() => {});
    api('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);
  return { brands, categories };
}

const PAGE_SIZE = 10;

function ProductGrid({ params, title }) {
  const [cards, setCards] = useState([]); const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ sort: 'mixed', category: '', brand: '', minPrice: '', maxPrice: '', page: 1 });
  const { brands, categories } = useCatalogMeta();
  const paramsKey = JSON.stringify(params);
  // Page is managed by scroll loading, not by filters.
  const { page: _filterPage, ...filterValues } = filters;
  const filtersKey = JSON.stringify(filterValues);
  const requestRef = useRef(0); // bumped on reset so stale responses are ignored
  const busyRef = useRef(false);
  const stateRef = useRef({});
  stateRef.current = { page, totalPages, params, filterValues };
  const sentinelRef = useRef(null);
  const hasMore = page < totalPages;

  const fetchPage = (pageToLoad, append) => {
    if (busyRef.current) return;
    busyRef.current = true;
    const requestId = requestRef.current;
    const { params: p, filterValues: f } = stateRef.current;
    if (append) setLoadingMore(true); else setLoading(true);
    const qs = new URLSearchParams({
      ...p,
      ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')),
      page: String(pageToLoad), limit: String(PAGE_SIZE)
    });
    api(`/api/products?${qs}`).then((d) => {
      if (requestRef.current !== requestId) return; // filters/search changed mid-fetch
      setTotalPages(d.totalPages); setPage(pageToLoad); setError('');
      setCards((prev) => {
        if (!append) return d.cards;
        const seen = new Set(prev.map((c) => c.cardId));
        return [...prev, ...d.cards.filter((c) => !seen.has(c.cardId))];
      });
    }).catch((e) => { if (requestRef.current === requestId) setError(e.message); })
      .finally(() => {
        if (requestRef.current === requestId) { busyRef.current = false; setLoading(false); setLoadingMore(false); }
      });
  };

  // Reset to the first 10 whenever the page params or filters/sort/search change.
  useEffect(() => {
    requestRef.current += 1;
    busyRef.current = false;
    setCards([]); setPage(1); setTotalPages(1); setLoadingMore(false);
    fetchPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, filtersKey]);

  // Load the next 10 as the user scrolls near the bottom.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !busyRef.current) {
        fetchPage(stateRef.current.page + 1, true);
      }
    }, { rootMargin: '400px' });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, page, cards.length]);

  return (
    <section>
      {title && <h1 className="page-title">{title}</h1>}
      <FilterBar filters={filters} setFilters={setFilters} brands={brands} categories={categories} />
      {error && <p className="alert alert-error">{error}. Is the server running and seeded?</p>}
      {loading ? <div className="grid" role="status" aria-label="Loading products"><SkeletonCards count={PAGE_SIZE} /></div>
        : cards.length === 0 ? <p className="muted center">No products found. Try another search or call us on <span className="notranslate" translate="no">{SHOP.phones[0]}</span>.</p>
        : (
          <div className="grid" {...(loadingMore ? { role: 'status', 'aria-label': 'Loading more products' } : {})}>
            {cards.map((c) => <ProductCard key={c.cardId} card={c} />)}
            {loadingMore && <SkeletonCards count={4} />}
          </div>
        )}
      {!loading && cards.length > 0 && (
        <>
          <div ref={sentinelRef} aria-hidden="true" />
          {!hasMore && cards.length > PAGE_SIZE && <p className="muted center">You have seen all products.</p>}
        </>
      )}
    </section>
  );
}

export function HomePage() {
  const [banners, setBanners] = useState([]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const { categories } = useCatalogMeta();
  useEffect(() => { api('/api/banners').then((d) => setBanners(d.banners)).catch(() => {}); }, []);
  useEffect(() => {
    if (banners.length < 2) return undefined;
    const t = setInterval(() => setBannerIdx((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);
  const banner = banners[bannerIdx];

  return (
    <main className="container">
      {banner && (
        <Link to={`/banner/${banner._id}`} className="banner">
          {banner.mediaType === 'video'
            ? <video src={banner.mediaUrl} autoPlay muted loop playsInline />
            : <img src={banner.mediaUrl} alt={banner.title} />}
          <span className="banner-title">{banner.title}</span>
          {banners.length > 1 && <span className="banner-dots">{banners.map((b, i) => <i key={b._id} className={i === bannerIdx ? 'on' : ''} />)}</span>}
        </Link>
      )}
      <div className="category-strip">
        {categories.map((c) => (
          <Link key={c._id} to={`/category/${c.slug}`} className="category-chip">{c.name}</Link>
        ))}
        <a className="category-chip chip-call" href={`tel:+91${SHOP.phones[0]}`}>Call for Repair</a>
      </div>
      <p className="delivery-note">Same-day delivery in Andheri &amp; nearby · Order online, we call you for payment &amp; delivery</p>
      <ProductGrid params={{}} />
    </main>
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const subcategory = searchParams.get('subcategory') || '';
  const categoryName = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <main className="container">
      <ProductGrid params={{ category: slug, ...(subcategory ? { subcategory } : {}) }} title={subcategory || categoryName} />
    </main>
  );
}

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  return (
    <main className="container">
      <ProductGrid params={{ search: q }} title={`Results for "${q}"`} />
    </main>
  );
}

export function ProductPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToCart } = useStore();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [variantId, setVariantId] = useState(searchParams.get('variant') || '');
  const [qty, setQty] = useState(1);
  const [error, setError] = useState('');
  const [viewerIdx, setViewerIdx] = useState(null); // fullscreen image viewer
  const [heroIdx, setHeroIdx] = useState(0); // main image shown (swipe/thumbs)
  const heroSwipe = useSwipe(() => setHeroIdx((i) => i - 1), () => setHeroIdx((i) => i + 1));
  const viewerSwipe = useSwipe(
    () => setViewerIdx((i) => (i === null ? i : i - 1)),
    () => setViewerIdx((i) => (i === null ? i : i + 1)),
  );

  // Variant (or product) change: main image resets to that variant's photo.
  useEffect(() => { setHeroIdx(0); }, [variantId, slug]);

  useEffect(() => {
    api(`/api/products/${slug}`).then((d) => {
      setProduct(d.product); setRelated(d.relatedCards || []);
      setVariantId((cur) => (d.product.variants.some((v) => v._id === cur) ? cur : d.product.variants[0]?._id || ''));
      document.title = `${d.product.name} — Pal Electrical Plumbing and Hardware`;
    }).catch((e) => setError(e.message));
    return () => { document.title = 'Pal Electrical Plumbing and Hardware — Andheri East, Mumbai'; };
  }, [slug]);

  // Fullscreen viewer: Esc/arrows + lock body scroll while open.
  useEffect(() => {
    if (viewerIdx === null) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setViewerIdx(null);
      else if (e.key === 'ArrowRight') setViewerIdx((i) => (i === null ? i : i + 1));
      else if (e.key === 'ArrowLeft') setViewerIdx((i) => (i === null ? i : i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener('keydown', onKey); };
  }, [viewerIdx === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <main className="container"><p className="alert alert-error">{error}</p></main>;
  if (!product) return <ProductDetailSkeleton />;
  const variant = product.variants.find((v) => v._id === variantId) || product.variants[0];
  const card = { productId: product._id, slug: product.slug, name: product.name, brand: variant.brand || product.brand, image: variant.image || (variant.images || [])[0] || product.images[0] || '', variant };
  // Selected variant's own photos first, then product photos.
  const gallery = [...new Set([...(variant.images || []), card.image, ...(product.images || [])].filter(Boolean))];
  const wrap = (i) => (gallery.length ? ((i % gallery.length) + gallery.length) % gallery.length : 0);
  const heroPos = wrap(heroIdx);
  const viewerPos = viewerIdx === null || !gallery.length ? null : wrap(viewerIdx);

  return (
    <main className="container product-page">
      <p className="breadcrumb"><Link to="/">Home</Link> / {product.categoryName} / {product.subcategoryName}</p>
      <div className="product-main">
        <div className="product-gallery">
          <div className="hero-wrap">
            <img key={gallery[heroPos] || 'none'} className="product-hero" draggable={false}
              src={gallery[heroPos] || 'https://placehold.co/600x600/png?text=Pal+Electrical'} alt={product.name}
              {...(gallery.length > 1 ? heroSwipe.handlers : {})}
              onClick={() => { if (heroSwipe.consumeSwiped()) return; if (gallery.length) setViewerIdx(heroPos); }}
              title={gallery.length > 1 ? 'Swipe for more photos, tap to view full image' : 'Tap to view full image'} />
            {gallery.length > 1 && (
              <>
                <span className="hero-count notranslate" translate="no">{heroPos + 1} / {gallery.length}</span>
                <span className="hero-dots">{gallery.map((src, i) => <i key={src} className={i === heroPos ? 'on' : ''} />)}</span>
              </>
            )}
            {gallery.length > 0 && <span className="hero-zoom-hint">🔍 Tap to view full</span>}
          </div>
          {gallery.length > 1 && (
            <div className="thumb-row">
              {gallery.map((src, i) => (
                <img key={src} src={src} alt={product.name} loading="lazy" draggable={false}
                  className={i === heroPos ? 'selected' : ''} title="Tap to show this photo"
                  onClick={() => setHeroIdx(i)} />
              ))}
            </div>
          )}
          {product.variants.length > 1 && (
            <div className="variant-selector">
              <p className="variant-selector-label">
                <strong>Selected Variant:</strong>{' '}
                <span className="notranslate" translate="no">{variant.label}</span>
              </p>
              <div className="variant-tiles" role="listbox" aria-label="Choose variant">
                {product.variants.map((v) => (
                  <button key={v._id} type="button" role="option" aria-selected={v._id === variant._id}
                    className={`variant-tile ${v._id === variant._id ? 'selected' : ''}`} title={v.label}
                    onClick={() => { setVariantId(v._id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                    <span className="variant-tile-img">
                      <img src={v.image || (v.images || [])[0] || product.images[0] || 'https://placehold.co/300x300/png?text=Variant'}
                        alt={v.label} loading="lazy" draggable={false} />
                    </span>
                    <span className="variant-tile-name notranslate" translate="no">{v.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="product-info">
          {(variant.brand || product.brand) && <div className="card-brand notranslate" translate="no">{variant.brand || product.brand}</div>}
          <h1>{product.name}</h1>
          <p className="variant-label notranslate" translate="no">{variant.label}</p>
          <Price price={variant.price} mrp={variant.mrp} big />
          <p className="muted">Delivery fee &amp; payment decided on call. Same-day delivery in Andheri &amp; nearby.</p>
          {(variant.attributes || []).length > 0 && (
            <table className="spec-table"><tbody>
              {variant.attributes.map((a) => <tr key={a.key}><th>{a.key}</th><td className="notranslate" translate="no">{a.value}</td></tr>)}
            </tbody></table>
          )}
          {(product.featured || variant.featured) && <span className="tag">Best Seller</span>}
          <p>{variant.description || product.description}</p>
          <div className="qty-row">
            <span>Quantity</span>
            <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
            <strong className="notranslate" translate="no">{qty}</strong>
            <button onClick={() => setQty(qty + 1)} aria-label="Increase quantity">+</button>
          </div>
          <div className="product-actions">
            <button className="btn btn-outline" onClick={() => addToCart(card, qty)}>Add to Cart</button>
            <button className="btn btn-primary" onClick={() => { addToCart(card, qty); navigate('/checkout'); }}>Buy Now</button>
            <a className="btn btn-whatsapp" target="_blank" rel="noreferrer"
              href={`https://wa.me/91${SHOP.phones[0]}?text=${encodeURIComponent(`Hi, I want to enquire about ${product.name} (${variant.label}) - ${inr(variant.price)}`)}`}>WhatsApp Enquiry</a>
          </div>
        </div>
      </div>

      {related.length > 0 && <>
        <h2 className="section-title">Related Products</h2>
        <div className="grid">{related.map((c) => <ProductCard key={c.cardId} card={c} />)}</div>
      </>}

      {viewerPos !== null && (
        <div className="img-viewer" role="dialog" aria-label="Full product image"
          {...(gallery.length > 1 ? viewerSwipe.handlers : {})}
          onClick={() => { if (!viewerSwipe.consumeSwiped()) setViewerIdx(null); }}>
          <button type="button" className="img-viewer-close" aria-label="Close"
            onClick={(e) => { e.stopPropagation(); setViewerIdx(null); }}>×</button>
          {gallery.length > 1 && (
            <button type="button" className="img-viewer-nav img-viewer-prev" aria-label="Previous image"
              onClick={(e) => { e.stopPropagation(); setViewerIdx(viewerPos - 1); }}>‹</button>
          )}
          <img key={gallery[viewerPos]} src={gallery[viewerPos]} alt={product.name} draggable={false}
            onClick={(e) => e.stopPropagation()} />
          {gallery.length > 1 && (
            <button type="button" className="img-viewer-nav img-viewer-next" aria-label="Next image"
              onClick={(e) => { e.stopPropagation(); setViewerIdx(viewerPos + 1); }}>›</button>
          )}
          {gallery.length > 1 && (
            <>
              <div className="img-viewer-dots">{gallery.map((src, i) => <i key={src} className={i === viewerPos ? 'on' : ''} />)}</div>
              <span className="img-viewer-count notranslate" translate="no">{viewerPos + 1} / {gallery.length}</span>
            </>
          )}
        </div>
      )}
    </main>
  );
}

export function CartPage() {
  const { cart, cartTotal, setQty, removeFromCart } = useStore();
  const navigate = useNavigate();
  if (!cart.length) return (
    <main className="container center"><h1 className="page-title">Your Cart</h1>
      <p className="muted">Your cart is empty.</p><Link className="btn btn-primary" to="/">Continue Shopping</Link></main>
  );
  return (
    <main className="container">
      <h1 className="page-title">Your Cart</h1>
      {cart.map((i) => (
        <div key={i.key} className="cart-row">
          <img src={i.image || 'https://placehold.co/200x200/png?text=Item'} alt={i.name} />
          <div className="cart-info">
            <strong>{i.name}</strong>
            <span className="notranslate" translate="no">{i.variantLabel}</span>
            <Price price={i.price} mrp={i.mrp} />
          </div>
          <div className="qty-row">
            <button onClick={() => setQty(i.key, i.quantity - 1)} aria-label="Decrease">−</button>
            <strong className="notranslate" translate="no">{i.quantity}</strong>
            <button onClick={() => setQty(i.key, i.quantity + 1)} aria-label="Increase">+</button>
          </div>
          <strong className="notranslate" translate="no">{inr(i.price * i.quantity)}</strong>
          <button className="btn btn-ghost btn-sm" onClick={() => removeFromCart(i.key)}>Remove</button>
        </div>
      ))}
      <div className="cart-summary">
        <p>Total: <strong className="notranslate" translate="no">{inr(cartTotal)}</strong></p>
        <p className="muted">Delivery fee &amp; payment will be decided on our call.</p>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/checkout')}>Place Order</button>
      </div>
    </main>
  );
}

function LocationMap({ lat, lng, setLatLng, onPinMoved }) {
  const mapRef = useRef(null); const markerRef = useRef(null); const leafletRef = useRef(null);
  const wrapRef = useRef(null);
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const callbacksRef = useRef({ setLatLng, onPinMoved });
  callbacksRef.current = { setLatLng, onPinMoved };

  // Locked by default so a finger starting on the map scrolls the PAGE,
  // not the map. Tap the map to unlock (move pin / zoom), Done or tap
  // outside locks it again.
  function applyLock(map, marker, on) {
    const method = on ? 'enable' : 'disable';
    if (map.dragging) map.dragging[method]();
    if (map.scrollWheelZoom) map.scrollWheelZoom[method]();
    if (map.touchZoom) map.touchZoom[method]();
    if (map.doubleClickZoom) map.doubleClickZoom[method]();
    if (map.boxZoom) map.boxZoom[method]();
    if (map.keyboard) map.keyboard[method]();
    if (marker && marker.dragging) marker.dragging[method]();
  }
  function setMapActive(on) {
    activeRef.current = on; setActive(on);
    const map = mapRef.current?._map;
    if (map) applyLock(map, markerRef.current, on);
  }

  useEffect(() => {
    let cancelled = false;
    import('leaflet').then((L) => {
      if (cancelled || !mapRef.current || leafletRef.current) return;
      leafletRef.current = L;
      const map = L.map(mapRef.current, {
        dragging: false, scrollWheelZoom: false, touchZoom: false,
        doubleClickZoom: false, boxZoom: false, keyboard: false, zoomControl: false
      }).setView([lat || SHOP.lat, lng || SHOP.lng], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
      const marker = L.marker([lat || SHOP.lat, lng || SHOP.lng], { draggable: false }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        callbacksRef.current.setLatLng(p.lat, p.lng);
        if (callbacksRef.current.onPinMoved) callbacksRef.current.onPinMoved(p.lat, p.lng);
      });
      map.on('click', (e) => {
        if (!activeRef.current) return; // first tap only unlocks, pin stays
        marker.setLatLng(e.latlng);
        callbacksRef.current.setLatLng(e.latlng.lat, e.latlng.lng);
        if (callbacksRef.current.onPinMoved) callbacksRef.current.onPinMoved(e.latlng.lat, e.latlng.lng);
      });
      markerRef.current = marker; mapRef.current._map = map;
      applyLock(map, marker, activeRef.current);
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (markerRef.current && lat && lng) {
      markerRef.current.setLatLng([lat, lng]);
      if (mapRef.current?._map) mapRef.current._map.setView([lat, lng], 16);
    }
  }, [lat, lng]);
  useEffect(() => {
    if (!active) return undefined;
    const onOutside = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setMapActive(false); };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <div ref={wrapRef} className={`map-wrap${active ? ' map-active' : ' map-locked'}`}>
      <div ref={mapRef} className="map-box" aria-label="Delivery location map. Tap the map to move the pin to your building." />
      {!active && (
        <button type="button" className="map-lock-overlay" onClick={() => setMapActive(true)} aria-label="Tap map to move pin">
          <span className="map-hint">📍 Tap map to move pin</span>
        </button>
      )}
      {active && (
        <>
          <span className="map-hint map-hint-active">Map active — drag pin or tap place</span>
          <button type="button" className="map-done-btn" onClick={() => setMapActive(false)}>Done</button>
        </>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const { cart, cartTotal, clearCart, user } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', mobile: user?.mobile || '', address: '', area: '', pincode: '' });
  const [latLng, setLatLng] = useState({ lat: null, lng: null });
  const [error, setError] = useState(''); const [placing, setPlacing] = useState(false);
  const [locMsg, setLocMsg] = useState('');
  // Values WE auto-filled from location — only these (or empty fields) may
  // be overwritten by a later GPS/pin lookup. Anything the customer typed
  // or edited themselves is never overwritten.
  const autoFilledRef = useRef({ address: '', area: '', pincode: '' });
  const geocodeSeqRef = useRef(0);
  const geocodeTimerRef = useRef(null);
  const lastGeocodeAtRef = useRef(0);

  useEffect(() => {
    if (user?.addresses?.length) {
      const a = user.addresses[0];
      setForm((f) => ({ name: a.name || f.name, mobile: a.mobile || f.mobile, address: a.address || '', area: a.area || '', pincode: a.pincode || '' }));
      if (a.lat && a.lng) setLatLng({ lat: a.lat, lng: a.lng });
    }
  }, [user]);

  function applyGeocoded(found) {
    setForm((f) => {
      const next = { ...f };
      for (const k of ['address', 'area', 'pincode']) {
        if (found[k] && (!f[k] || f[k] === autoFilledRef.current[k])) {
          next[k] = found[k];
          autoFilledRef.current[k] = found[k];
        }
      }
      return next;
    });
  }

  // Debounced + throttled (Nominatim fair use ~1 req/sec), stale replies ignored.
  function fetchAddressFor(lat, lng, delay = 0) {
    const seq = ++geocodeSeqRef.current;
    if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    const wait = Math.max(delay, 1100 - (Date.now() - lastGeocodeAtRef.current), 0);
    setLocMsg('Fetching address...');
    geocodeTimerRef.current = setTimeout(async () => {
      lastGeocodeAtRef.current = Date.now();
      try {
        const found = await reverseGeocode(lat, lng);
        if (seq !== geocodeSeqRef.current) return;
        applyGeocoded(found);
        if (found.pincode) {
          setLocMsg(`Address filled from location${found.area ? ` — ${found.area}` : ''} ${found.pincode}. Please check your flat/building. Tap map to adjust pin.`);
        } else {
          setLocMsg('Location set, but pincode was not found. Please enter pincode manually.');
        }
      } catch {
        if (seq !== geocodeSeqRef.current) return;
        setLocMsg('Location set. Address could not be fetched — please enter pincode and address manually.');
      }
    }, wait);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) { setLocMsg('Location is not supported in this browser. Please type your address.'); return; }
    setLocMsg('Asking location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        fetchAddressFor(pos.coords.latitude, pos.coords.longitude);
      },
      () => setLocMsg('Location permission denied. Please type your address and area.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handlePinMoved(lat, lng) {
    fetchAddressFor(lat, lng, 600);
  }

  async function placeOrder(e) {
    e.preventDefault(); setError(''); setPlacing(true);
    try {
      const d = await api('/api/orders', {
        method: 'POST',
        body: { ...form, lat: latLng.lat, lng: latLng.lng, items: cart.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })) }
      });
      clearCart();
      navigate('/order-success', { state: { order: d.order } });
    } catch (err) { setError(err.message); }
    finally { setPlacing(false); }
  }

  if (!cart.length) return <main className="container center"><h1 className="page-title">Checkout</h1><p className="muted">Your cart is empty.</p><Link className="btn btn-primary" to="/">Continue Shopping</Link></main>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <main className="container narrow">
      <h1 className="page-title">Checkout</h1>
      <p className="muted">No online payment. We will call you to confirm payment &amp; delivery. Same-day delivery in Andheri &amp; nearby.</p>
      <form onSubmit={placeOrder} className="form" autoComplete="off">
        <label>Full Name<input required value={form.name} onChange={set('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>
        <label>Mobile Number<input required value={form.mobile} onChange={set('mobile')} inputMode="numeric" maxLength="10" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-mobile" data-lpignore="true" data-form-type="other" /></label>
        <label>Full Address<textarea required value={form.address} onChange={set('address')} rows="3" placeholder="Flat / building / street / landmark" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Area
          <input value={form.area} onChange={set('area')} list="priority-areas" placeholder="e.g. Andheri East" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <datalist id="priority-areas">{PRIORITY_AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        </label>
        <label>Pincode<input value={form.pincode} onChange={set('pincode')} inputMode="numeric" maxLength="6" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <button type="button" className="btn btn-outline" onClick={useCurrentLocation}>Use My Current Location</button>
        {locMsg && <p className="muted">{locMsg}</p>}
        <LocationMap lat={latLng.lat} lng={latLng.lng} setLatLng={(lat, lng) => setLatLng({ lat, lng })} onPinMoved={handlePinMoved} />
        <div className="cart-summary">
          {cart.map((i) => <p key={i.key}>{i.name} ({i.variantLabel}) × {i.quantity} — <span className="notranslate" translate="no">{inr(i.price * i.quantity)}</span></p>)}
          <p>Total: <strong className="notranslate" translate="no">{inr(cartTotal)}</strong> <span className="muted">+ delivery fee (told on call)</span></p>
        </div>
        {error && <p className="alert alert-error">{error}</p>}
        <button className="btn btn-primary btn-lg" disabled={placing}>{placing ? 'Placing order...' : 'Place Order'}</button>
      </form>
    </main>
  );
}

export function OrderSuccessPage() {
  const { state } = useLocation();
  const order = state?.order;
  if (!order) return <main className="container center"><h1 className="page-title">Order Placed</h1><Link className="btn btn-primary" to="/">Continue Shopping</Link></main>;
  const lines = order.items.map((i) => `• ${i.productName} (${i.variantLabel}) x${i.quantity} = ${inr(i.price * i.quantity)}`).join('\n');
  const waText = `New Order ${order.orderCode}\nName: ${order.name}\nMobile: ${order.mobile}\nAddress: ${order.address}, ${order.area} ${order.pincode}\n${lines}\nTotal: ${inr(order.total)}`;
  return (
    <main className="container narrow center">
      <div className="success-icon">✓</div>
      <h1 className="page-title">Order Placed Successfully</h1>
      <p>Order ID: <strong className="notranslate" translate="no">{order.orderCode}</strong></p>
      <p>We will call you shortly on <strong className="notranslate" translate="no">{order.mobile}</strong> to confirm payment and delivery.</p>
      <p>For order status, call us: {SHOP.phones.map((p) => <a key={p} href={`tel:+91${p}`} className="notranslate" translate="no"> {p}</a>)}</p>
      <div className="cart-summary left">
        {order.items.map((i, idx) => <p key={idx}>{i.productName} ({i.variantLabel}) × {i.quantity} — <span className="notranslate" translate="no">{inr(i.price * i.quantity)}</span></p>)}
        <p>Total: <strong className="notranslate" translate="no">{inr(order.total)}</strong></p>
      </div>
      <a className="btn btn-whatsapp btn-lg" target="_blank" rel="noreferrer" href={`https://wa.me/91${SHOP.phones[0]}?text=${encodeURIComponent(waText)}`}>Send Order on WhatsApp</a>
      <p><Link className="btn btn-outline" to="/">Continue Shopping</Link></p>
    </main>
  );
}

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

export function AccountPage() {
  const { user, setUser, logout, showToast } = useStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState({ name: '', mobile: '', email: '', password: '' });
  const [addr, setAddr] = useState({ label: 'Home', name: '', mobile: '', address: '', area: '', pincode: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfile({ name: user.name || '', mobile: user.mobile || '', email: user.email || '', password: '' });
    api('/api/orders/my').then((d) => setOrders(d.orders)).catch(() => {});
  }, [user]);

  if (!user) return <main className="container narrow center"><h1 className="page-title">My Account</h1><p className="muted">Please login to see your saved addresses and past orders.</p><Link className="btn btn-primary" to="/login">Login / Register</Link></main>;

  async function saveProfile(e) {
    e.preventDefault(); setError('');
    try { const d = await api('/api/auth/me', { method: 'PUT', body: profile }); setUser(d.user); showToast('Details saved'); }
    catch (err) { setError(err.message); }
  }
  async function addAddress(e) {
    e.preventDefault();
    try { const d = await api('/api/auth/me/addresses', { method: 'POST', body: addr }); setUser(d.user); setAddr({ label: 'Home', name: '', mobile: '', address: '', area: '', pincode: '' }); showToast('Address saved'); }
    catch (err) { setError(err.message); }
  }
  async function deleteAddress(id) {
    const d = await api(`/api/auth/me/addresses/${id}`, { method: 'DELETE' }); setUser(d.user);
  }
  const setP = (k) => (e) => setProfile((f) => ({ ...f, [k]: e.target.value }));
  const setA = (k) => (e) => setAddr((f) => ({ ...f, [k]: e.target.value }));

  return (
    <main className="container narrow">
      <h1 className="page-title">My Account</h1>
      {error && <p className="alert alert-error">{error}</p>}
      <h2 className="section-title">My Details</h2>
      <form onSubmit={saveProfile} className="form" autoComplete="off">
        <label>Name<input value={profile.name} onChange={setP('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Mobile<input value={profile.mobile} onChange={setP('mobile')} maxLength="10" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Email<input value={profile.email} onChange={setP('email')} type="email" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>New Password (leave blank to keep)<input type="password" value={profile.password} onChange={setP('password')} autoComplete="new-password" name="pal-new-password" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-lpignore="true" data-form-type="other" /></label>
        <button className="btn btn-primary">Save Details</button>
      </form>

      <h2 className="section-title">Saved Addresses</h2>
      {(user.addresses || []).map((a) => (
        <div key={a._id} className="list-row"><div><strong>{a.label}</strong><p>{a.name} · {a.mobile}</p><p>{a.address}, {a.area} {a.pincode}</p></div>
          <button className="btn btn-ghost btn-sm" onClick={() => deleteAddress(a._id)}>Delete</button></div>
      ))}
      <form onSubmit={addAddress} className="form" autoComplete="off">
        <label>Label<input value={addr.label} onChange={setA('label')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Name<input value={addr.name} onChange={setA('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Mobile<input value={addr.mobile} onChange={setA('mobile')} maxLength="10" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Address<textarea required value={addr.address} onChange={setA('address')} rows="2" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Area<input value={addr.area} onChange={setA('area')} list="priority-areas" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /><datalist id="priority-areas">{PRIORITY_AREAS.map((a) => <option key={a} value={a} />)}</datalist></label>
        <label>Pincode<input value={addr.pincode} onChange={setA('pincode')} maxLength="6" inputMode="numeric" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <button className="btn btn-outline">Add Address</button>
      </form>

      <h2 className="section-title">Past Orders</h2>
      {orders.length === 0 && <p className="muted">No orders yet.</p>}
      {orders.map((o) => (
        <div key={o._id} className="list-row"><div>
          <strong className="notranslate" translate="no">{o.orderCode}</strong> · {new Date(o.createdAt).toLocaleString('en-IN')} · <span className="capitalize">{o.status}</span>
          <p>{o.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ')}</p>
          <p>Total: <strong className="notranslate" translate="no">{inr(o.total)}</strong> · For status call <a href={`tel:+91${SHOP.phones[0]}`} className="notranslate" translate="no">{SHOP.phones[0]}</a></p>
        </div></div>
      ))}
      <button className="btn btn-ghost" onClick={() => { logout(); navigate('/'); }}>Logout</button>
    </main>
  );
}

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

export function BannerPage() {
  const { id } = useParams();
  const [banner, setBanner] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api(`/api/banners/${id}`).then((d) => setBanner(d.banner)).catch((e) => setError(e.message)); }, [id]);
  if (error) return <main className="container"><p className="alert alert-error">{error}</p></main>;
  if (!banner) return <main className="container"><p className="muted center">Loading...</p></main>;
  return (
    <main className="container narrow">
      {banner.mediaType === 'video'
        ? <video className="banner-detail-media" src={banner.mediaUrl} controls autoPlay muted loop playsInline />
        : <img className="banner-detail-media" src={banner.mediaUrl} alt={banner.title} />}
      <h1 className="page-title">{banner.title}</h1>
      <p className="banner-paragraph">{banner.paragraph}</p>
      <p><a className="btn btn-primary" href={`tel:+91${SHOP.phones[0]}`}>Call {SHOP.phones[0]}</a>{' '}
        <Link className="btn btn-outline" to="/">Shop Products</Link></p>
    </main>
  );
}
