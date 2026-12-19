import React, { useState } from 'react';
import { Icon, icons } from './Logo';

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
