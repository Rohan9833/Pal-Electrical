import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductGrid } from './components/ProductGrid';

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  return (
    <main className="container">
      <ProductGrid params={{ search: q }} title={`Results for "${q}"`} />
    </main>
  );
}
