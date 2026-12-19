import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ProductGrid } from './components/ProductGrid';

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
