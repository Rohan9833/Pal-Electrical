import React, { useState, useEffect, useRef } from 'react';
import { FilterBar } from '../../components/common/FilterBar';
import { ProductCard } from '../../components/product/ProductCard';
import { SkeletonCards } from '../../components/skeletons/Skeletons';
import { useCatalogMeta } from '../../hooks/useCatalogMeta';
import { api, SHOP } from '../../services/api';

const PAGE_SIZE = 10;

export function ProductGrid({ params, title }) {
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
