'use client';

import Link from 'next/link';
import { Icon } from './Icons';
import BagSizeTrigger from './BagSizeTrigger';
import { discountPercent, isOnSale } from '../lib/sale';

export default function QuickShopRail({ products = [] }) {
  if (!products.length) return null;
  return <section className="quick-shop-section" aria-labelledby="quick-shop-title">
    <div className="container">
      <div className="quick-shop-heading"><div><span className="eyebrow">اختيارات جاهزة للبيت</span><h2 id="quick-shop-title">تسوّق الآن</h2></div><Link prefetch={false} href="/shop">عرض كل السجاد ←</Link></div>
      <div className="quick-shop-rail">
        {products.slice(0, 12).map(product => {
          const sale = isOnSale(product);
          const percent = sale ? discountPercent(product.basePrice, product.compareAt) : null;
          const detail = product.variants?.find(variant => variant?.color && !['افتراضي'].includes(String(variant.color).trim()))?.color || product.category?.name || '';
          const secondaryImage = product.variants?.find(variant => variant?.image && variant.image !== product.image)?.image;
          return <article className="quick-shop-card" key={product.id}>
            <Link prefetch={false} href={`/product/${product.slug}`} className="quick-shop-image"><img className="quick-shop-image-primary" src={product.image} alt={[product.name,detail,'سجادة'].filter(Boolean).join(' · ')} loading="lazy" decoding="async"/>{secondaryImage&&<img className="quick-shop-image-secondary" src={secondaryImage} alt="" aria-hidden="true" loading="lazy" decoding="async"/>}{percent!==null&&<span className="sale-badge atabeh-discount-badge-v34"><bdi dir="ltr">-{percent}%</bdi></span>}</Link>
            <div className="quick-shop-body"><Link prefetch={false} href={`/product/${product.slug}`}><strong>{product.name}</strong></Link>{detail&&<small>{detail}</small>}<div className="quick-shop-price">من {Number(product.basePrice)} <bdi dir="ltr">₪/م²</bdi>{sale && <del>{Number(product.compareAt)} ₪/م²</del>}</div><BagSizeTrigger product={product} className="quick-shop-add"><Icon name="bag" size={16}/> إضافة سريعة</BagSizeTrigger></div>
          </article>;
        })}
        <Link prefetch={false} className="quick-shop-more" href="/shop"><span>كل السجاد</span><b>اكتشف التشكيلة كاملة</b><Icon name="arrow" size={20}/></Link>
      </div>
    </div>
  </section>;
}
