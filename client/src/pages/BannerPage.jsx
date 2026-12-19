import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, SHOP } from '../services/api';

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
