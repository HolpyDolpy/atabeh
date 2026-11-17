'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';

export default function MegaMenu({ categories,products=[] }) {
  const ref=useRef(null);
  const [opened,setOpened]=useState(false);
  useEffect(()=>{
    function close(event){if(ref.current?.open&&!ref.current.contains(event.target))ref.current.removeAttribute('open')}
    function escape(event){if(event.key==='Escape'){ref.current?.removeAttribute('open');ref.current?.querySelector('summary')?.focus()}}
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape)};
  },[]);
  const close=()=>{ref.current?.removeAttribute('open');setOpened(false)};
  const visibleCategories=categories.slice(0,12);
  const middle=Math.ceil(visibleCategories.length/2);
  return <details ref={ref} className="mega mega-v7" onToggle={event=>setOpened(event.currentTarget.open)}>
    <summary><Icon name="menu" size={18}/><span className="atabeh-mega-menu-label">كل الأقسام</span></summary>
    {opened&&<div className="mega-panel mega-panel-v7 mega-panel-v28" onClick={e=>{if(e.target.closest('a'))close()}}>
      <div><h4>الأنواع المتاحة</h4>{visibleCategories.length?visibleCategories.slice(0,middle).map(c=><Link prefetch={false} key={c.slug} href={`/shop?category=${c.slug}`}>{c.name}</Link>):<span className="small">تصفح المتجر لاكتشاف المتاح.</span>}</div>
      <div><h4>المزيد من الأنواع</h4>{visibleCategories.slice(middle).map(c=><Link prefetch={false} key={c.slug} href={`/shop?category=${c.slug}`}>{c.name}</Link>)}<Link prefetch={false} href="/shop">كل السجاد</Link></div>
      <div className="mega-products-v28"><div className="mega-products-heading-v28"><span>اختيارات تتجدد</span><Link prefetch={false} href="/shop">عرض الكل ←</Link></div>{products.length?<div className="mega-products-grid-v28">{products.map((product,i)=><Link prefetch={false} key={product.slug} href={`/product/${product.slug}`} className={`mega-product-card-v28 ${i===0?'mega-product-card-v28--featured':''}`}>{opened&&<StoreImage src={product.image||'/images/room-rug-preview.webp'} alt={product.name} fill sizes="220px"/>}<span><small>{product.category?.name||'من تشكيلتنا'}</small><strong>{product.name}</strong></span></Link>)}</div>:<div className="mega-products-empty-v28"><strong>اكتشف تشكيلتنا</strong><span>المنتجات التي تضيفها ستظهر هنا تلقائياً.</span><Link prefetch={false} href="/shop">عرض كل السجاد ←</Link></div>}</div>
    </div>}
  </details>;
}
