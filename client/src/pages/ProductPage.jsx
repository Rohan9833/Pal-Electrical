import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Price } from '../components/common/Price';
import { ProductCard } from '../components/product/ProductCard';
import { ProductDetailSkeleton } from '../components/skeletons/Skeletons';
import { useStore } from '../context/StoreContext';
import { useSwipe } from '../hooks/useSwipe';
import { api, inr, SHOP } from '../services/api';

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
