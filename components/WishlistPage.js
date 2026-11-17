'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import StoreImage from './StoreImage';
import WishlistToggle from './WishlistToggle';

export default function WishlistPage(){
  const [items,setItems]=useState([]);
  useEffect(()=>{
    const read=()=>{
      try{const parsed=JSON.parse(localStorage.getItem('atabeh_wishlist')||'[]');setItems(Array.isArray(parsed)?parsed:[])}catch{setItems([])}
    };
    read();
    window.addEventListener('atabeh-wishlist-updated',read);
    return ()=>window.removeEventListener('atabeh-wishlist-updated',read);
  },[]);
  if(!items.length)return <div className="wishlist-empty"><span className="eyebrow">مفضّلتك</span><h2>لم تحفظ أي سجادة بعد</h2><p>احفظ القطع التي تحبها لتعود إليها وتقارنها بسهولة.</p><Link className="btn btn-primary" href="/shop">تصفّح السجاد</Link></div>;
  return <div className="wishlist-grid">{items.map(item=><article className="wishlist-card" key={item.slug}><div className="wishlist-card-image"><Link href={`/product/${item.slug}`}><StoreImage src={item.image||'/images/room-rug-preview.webp'} alt={item.name} fill sizes="(max-width: 680px) 42vw, 220px"/></Link><WishlistToggle product={item} compact/></div><div className="wishlist-card-body"><span className="small">{item.category||'سجاد منار العتبة'}</span><h2><Link href={`/product/${item.slug}`}>{item.name}</Link></h2><strong>{item.basePrice} ₪ <small>/ م²</small></strong><Link className="wishlist-card-link" href={`/product/${item.slug}`}>اختيار المقاس ←</Link></div></article>)}</div>;
}
