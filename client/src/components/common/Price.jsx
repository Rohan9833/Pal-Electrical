import React from 'react';
import { inr } from '../../services/api';

export function Price({ price, mrp, big }) {
  const off = mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <span className={`price notranslate ${big ? 'price-big' : ''}`} translate="no">
      <strong>{inr(price)}</strong>
      {off > 0 && <><s>{inr(mrp)}</s><em>{off}% off</em></>}
    </span>
  );
}
