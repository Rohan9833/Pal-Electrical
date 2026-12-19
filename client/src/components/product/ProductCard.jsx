import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Price } from '../common/Price';
import { useStore } from '../../context/StoreContext';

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
