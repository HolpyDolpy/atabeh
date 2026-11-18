'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './Icons';

function addToCart(product, variantId) {
  const key = 'atabeh_cart';
  const cart = JSON.parse(localStorage.getItem(key) || '[]');
  const existing = cart.find(item => item.variantId === variantId);
  if (existing) existing.quantity = Math.min(10, Number(existing.quantity || 0) + 1);
  else cart.push({ productId: product.id, variantId, quantity: 1 });
  localStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new Event('atabeh-cart-updated'));
}

export default function QuickShopRail({ products = [] }) {
  const [open, setOpen] = useState(null);
  const [selected, setSelected] = useState({});
  if (!products.length) return null;
  return <section className="quick-shop-section" aria-labelledby="quick-shop-title">
    <div className="container">
      <div className="quick-shop-heading"><div><span className="eyebrow">اختيارات جاهزة للبيت</span><h2 id="quick-shop-title">تسوّق الآن</h2></div><Link href="/shop">عرض كل السجاد ←</Link></div>
      <div className="quick-shop-rail">
        {products.slice(0, 12).map(product => {
          const variants = (product.variants || []).filter(item => item.active !== false && Number(item.stock) > 0);
          const variantId = selected[product.id] || variants[0]?.id;
          const sale = Number(product.compareAt) > Number(product.basePrice);
          return <article className="quick-shop-card" key={product.id}>
            <Link href={`/product/${product.slug}`} className="quick-shop-image"><img src={product.image} alt={product.name} loading="lazy" decoding="async"/><span>{sale ? 'عرض' : 'متاح الآن'}</span></Link>
            <div className="quick-shop-body"><small>{product.category?.name || 'سجاد'}</small><Link href={`/product/${product.slug}`}><strong>{product.name}</strong></Link><div className="quick-shop-price">من {Number(product.basePrice)} <bdi dir="ltr">₪</bdi>{sale && <del>{Number(product.compareAt)} ₪</del>}</div><button type="button" className="quick-shop-add" onClick={() => setOpen(open === product.id ? null : product.id)} disabled={!variantId}><Icon name="bag" size={16}/> إضافة سريعة</button></div>
            {open === product.id && <div className="quick-shop-picker"><label htmlFor={`quick-size-${product.id}`}>اختَر المقاس</label><select id={`quick-size-${product.id}`} value={variantId || ''} onChange={event => setSelected(current => ({ ...current, [product.id]: event.target.value }))}>{variants.map(variant => <option key={variant.id} value={variant.id}>{variant.size}{variant.color ? ` — ${variant.color}` : ''} · {Number(variant.price)} ₪</option>)}</select><button type="button" className="btn btn-primary" onClick={() => { addToCart(product, variantId); setOpen(null); }}>أضف إلى السلة</button></div>}
          </article>;
        })}
        <Link className="quick-shop-more" href="/shop"><span>كل السجاد</span><b>اكتشف التشكيلة كاملة</b><Icon name="arrow" size={20}/></Link>
      </div>
    </div>
  </section>;
}
