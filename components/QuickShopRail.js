'use client';

import Link from 'next/link';
import { Icon } from './Icons';
import BagSizeTrigger from './BagSizeTrigger';

export default function QuickShopRail({ products = [] }) {
  if (!products.length) return null;
  return <section className="quick-shop-section" aria-labelledby="quick-shop-title">
    <div className="container">
      <div className="quick-shop-heading"><div><span className="eyebrow">اختيارات جاهزة للبيت</span><h2 id="quick-shop-title">تسوّق الآن</h2></div><Link href="/shop">عرض كل السجاد ←</Link></div>
      <div className="quick-shop-rail">
        {products.slice(0, 12).map(product => {
          const sale = Number(product.compareAt) > Number(product.basePrice);
          return <article className="quick-shop-card" key={product.id}>
            <Link href={`/product/${product.slug}`} className="quick-shop-image"><img src={product.image} alt={product.name} loading="lazy" decoding="async"/><span>{sale ? 'عرض' : 'متاح الآن'}</span></Link>
            <div className="quick-shop-body"><small>{product.category?.name || 'سجاد'}</small><Link href={`/product/${product.slug}`}><strong>{product.name}</strong></Link><div className="quick-shop-price">من {Number(product.basePrice)} <bdi dir="ltr">₪</bdi>{sale && <del>{Number(product.compareAt)} ₪</del>}</div><BagSizeTrigger product={product} className="quick-shop-add"><Icon name="bag" size={16}/> إضافة سريعة</BagSizeTrigger></div>
          </article>;
        })}
        <Link className="quick-shop-more" href="/shop"><span>كل السجاد</span><b>اكتشف التشكيلة كاملة</b><Icon name="arrow" size={20}/></Link>
      </div>
    </div>
  </section>;
}
