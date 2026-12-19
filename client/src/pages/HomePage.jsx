import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCatalogMeta } from '../hooks/useCatalogMeta';
import { ProductGrid } from './components/ProductGrid';
import { api, SHOP } from '../services/api';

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
