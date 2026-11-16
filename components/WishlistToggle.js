'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icons';

function readWishlist(){
  try{const parsed=JSON.parse(localStorage.getItem('atabeh_wishlist')||'[]');return Array.isArray(parsed)?parsed:[]}catch{return []}
}

export default function WishlistToggle({product,compact=false}){
  const [saved,setSaved]=useState(false);
  useEffect(()=>setSaved(readWishlist().some(item=>item.slug===product.slug)),[product.slug]);
  function toggle(event){
    event.preventDefault();
    event.stopPropagation();
    const list=readWishlist();
    const next=saved?list.filter(item=>item.slug!==product.slug):[...list,{slug:product.slug,name:product.name,image:product.image,basePrice:Number(product.basePrice||0),category:product.category?.name||''}];
    localStorage.setItem('atabeh_wishlist',JSON.stringify(next.slice(-40)));
    setSaved(!saved);
    window.dispatchEvent(new Event('atabeh-wishlist-updated'));
  }
  return <button type="button" className={`wishlist-toggle${compact?' wishlist-toggle-compact':''}${saved?' is-saved':''}`} onClick={toggle} aria-label={saved?'إزالة من المفضلة':'إضافة إلى المفضلة'} aria-pressed={saved}><Icon name="heart" size={compact?17:19}/>{!compact&&<span>{saved?'محفوظ':'حفظ'}</span>}</button>;
}
