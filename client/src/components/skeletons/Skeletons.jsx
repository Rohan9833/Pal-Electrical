import React from 'react';

const SkLine = ({ w = '100%', h = 14, style }) => (
  <span className="sk sk-line" style={{ width: w, height: h, ...style }} />
);

export function SkeletonCard() {
  return (
    <article className="card skeleton-card" aria-hidden="true">
      <div className="card-img sk" />
      <div className="card-body">
        <SkLine w="42%" h={12} />
        <SkLine w="92%" h={16} />
        <SkLine w="68%" h={16} />
        <SkLine w="55%" h={13} />
        <SkLine w="48%" h={18} style={{ marginTop: 2 }} />
        <div className="card-actions">
          <span className="sk sk-btn" />
          <span className="sk sk-btn" />
        </div>
      </div>
    </article>
  );
}

export function SkeletonCards({ count = 10 }) {
  return <>{Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}</>;
}

export function ProductDetailSkeleton() {
  return (
    <main className="container product-page" role="status" aria-label="Loading product">
      <p className="breadcrumb"><SkLine w="46%" h={14} /></p>
      <div className="product-main" aria-hidden="true">
        <div className="product-gallery"><div className="sk sk-hero" /></div>
        <div className="product-info sk-info">
          <SkLine w="30%" h={12} />
          <SkLine w="88%" h={26} />
          <SkLine w="62%" h={26} />
          <SkLine w="40%" h={16} />
          <SkLine w="45%" h={30} style={{ marginTop: 4 }} />
          <SkLine w="96%" h={14} />
          <SkLine w="82%" h={14} />
          <div className="qty-row"><SkLine w={150} h={36} /></div>
          <div className="product-actions">
            <span className="sk sk-action-btn" />
            <span className="sk sk-action-btn" />
            <span className="sk sk-action-btn" />
          </div>
        </div>
      </div>
    </main>
  );
}

export function AdminProductSkeletonRows({ count = 10 }) {
  return (
    <div role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="pf-product-block skeleton-row" aria-hidden="true">
          <div className="list-row">
            <span className="thumb sk" />
            <div className="grow sk-grow">
              <SkLine w="58%" h={15} />
              <SkLine w="42%" h={12} />
            </div>
            <span className="sk sk-admin-btn" />
            <span className="sk sk-admin-btn" />
          </div>
          <div className="pf-variant-rows">
            <div className="pf-variant-row">
              <span className="thumb pf-thumb-sm sk" />
              <div className="grow sk-grow">
                <SkLine w="46%" h={13} />
                <SkLine w="64%" h={11} />
              </div>
              <span className="sk sk-admin-btn" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
