'use client';

import { useState } from 'react';
import ProductCard from './ProductCard';

const INITIAL_PRODUCTS = 6;
const PRODUCTS_PER_BATCH = 6;

export default function ProgressiveProductGrid({ products }) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_PRODUCTS);
  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;

  return (
    <>
      <div className="grid products products-v5">
        {visibleProducts.map((product, index) => (
          <ProductCard key={product.id} product={product} priority={index < 2} />
        ))}
      </div>
      {hasMore && (
        <div className="shop-load-more-v1">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setVisibleCount(current => Math.min(products.length, current + PRODUCTS_PER_BATCH))}
          >
            عرض المزيد من السجاد
          </button>
          <span aria-live="polite">{visibleProducts.length} من {products.length}</span>
        </div>
      )}
    </>
  );
}
