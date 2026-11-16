'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './Icons';

export default function WishlistLink(){
  const [count,setCount]=useState(0);
  useEffect(()=>{
    const read=()=>{
      try{setCount(JSON.parse(localStorage.getItem('atabeh_wishlist')||'[]').length)}catch{setCount(0)}
    };
    read();
    window.addEventListener('atabeh-wishlist-updated',read);
    return ()=>window.removeEventListener('atabeh-wishlist-updated',read);
  },[]);
  return <Link prefetch={false} className="clean-icon-link" href="/wishlist" aria-label={`المفضلة${count?`، ${count} منتج`:''}`}><Icon name="heart" size={19}/><span>المفضلة</span>{count>0&&<b>{count}</b>}</Link>;
}
