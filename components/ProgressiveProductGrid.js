'use client';

import { useEffect, useRef, useState } from 'react';
import ProductCard from './ProductCard';

const INITIAL_PRODUCTS = 6;
const PRODUCTS_PER_BATCH = 6;
const LOAD_AHEAD_PX = 200;

export default function ProgressiveProductGrid({ products }) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_PRODUCTS);
  const loadMoreRef = useRef(null);
  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) return;

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleCount(current => Math.min(products.length, current + PRODUCTS_PER_BATCH));
      }
    }, { rootMargin: `${LOAD_AHEAD_PX}px 0px` });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, products.length]);

  return (
    <>
      <div className="grid products products-v5">
        {visibleProducts.map((product, index) => (
          <ProductCard key={product.id} product={product} priority={index < 2} />
        ))}
      </div>
      <p className="shop-load-status-v1" aria-live="polite">
        {visibleProducts.length} من {products.length}
      </p>
      {hasMore && <div ref={loadMoreRef} className="shop-load-sentinel-v1" aria-hidden="true" />}
    </>
  );
}
