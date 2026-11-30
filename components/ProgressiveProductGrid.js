'use client';

import { useEffect, useRef, useState } from 'react';
import ProductCard from './ProductCard';

const INITIAL_PRODUCTS = 6;
const PRODUCTS_PER_BATCH = 6;
const LOAD_AHEAD_PX = 200;

export default function ProgressiveProductGrid({ products, loadUrl = null }) {
  const [loadedProducts, setLoadedProducts] = useState(products);
  const [visibleCount, setVisibleCount] = useState(INITIAL_PRODUCTS);
  const [nextUrl, setNextUrl] = useState(loadUrl);
  const [loading, setLoading] = useState(false);
  const loadMoreRef = useRef(null);
  const visibleProducts = loadedProducts.slice(0, visibleCount);
  const hasBuffered = visibleCount < loadedProducts.length;
  const hasMore = hasBuffered || Boolean(nextUrl);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) return;

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        if (hasBuffered) {
          setVisibleCount(current => Math.min(loadedProducts.length, current + PRODUCTS_PER_BATCH));
          return;
        }
        if (!nextUrl || loading) return;
        setLoading(true);
        fetch(nextUrl).then(response => {
          if (!response.ok) throw new Error('CATALOG_BATCH_FAILED');
          return response.json();
        }).then(data => {
          const incoming=Array.isArray(data.products)?data.products:[];
          setLoadedProducts(current=>[...current,...incoming]);
          setVisibleCount(current=>current+incoming.length);
          setNextUrl(data.hasMore?nextUrl.replace(/offset=\d+/,`offset=${Number(data.nextOffset)||loadedProducts.length+incoming.length}`):null);
        }).catch(()=>setNextUrl(null)).finally(()=>setLoading(false));
      }
    }, { rootMargin: `${LOAD_AHEAD_PX}px 0px` });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasBuffered, hasMore, loadedProducts.length, loading, nextUrl]);

  return (
    <>
      <div className="grid products products-v5">
        {visibleProducts.map((product, index) => (
          <ProductCard key={product.id} product={product} priority={index < 2} />
        ))}
      </div>
      <p className="shop-load-status-v1" aria-live="polite">
        {loading?'جارٍ تحميل المزيد…':nextUrl?`${visibleProducts.length} من المزيد`:visibleProducts.length}
      </p>
      {hasMore && <div ref={loadMoreRef} className="shop-load-sentinel-v1" aria-hidden="true" />}
    </>
  );
}
