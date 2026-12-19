import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export function useCatalogMeta() {
  const [brands, setBrands] = useState([]); const [categories, setCategories] = useState([]);
  useEffect(() => {
    api('/api/brands').then((d) => setBrands(d.brands)).catch(() => {});
    api('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);
  return { brands, categories };
}
