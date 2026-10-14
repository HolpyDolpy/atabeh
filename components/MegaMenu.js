'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Icon } from './Icons';

export default function MegaMenu({ categories }) {
  const ref=useRef(null);
  useEffect(()=>{
    function close(event){if(ref.current?.open&&!ref.current.contains(event.target))ref.current.removeAttribute('open')}
    function escape(event){if(event.key==='Escape'){ref.current?.removeAttribute('open');ref.current?.querySelector('summary')?.focus()}}
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape)};
  },[]);
  const close=()=>ref.current?.removeAttribute('open');
  const middle=Math.ceil(categories.length/2);
  return <details ref={ref} className="mega mega-v7">
    <summary><Icon name="menu" size={18}/> كل الأقسام</summary>
    <div className="mega-panel mega-panel-v7 mega-panel-v7--text-only" onClick={e=>{if(e.target.closest('a'))close()}}>
      <div><h4>الأنواع المتاحة</h4>{categories.length?categories.slice(0,middle).map(c=><Link key={c.slug} href={`/shop?category=${c.slug}`}>{c.name}</Link>):<span className="small">تصفح المتجر لاكتشاف المتاح.</span>}</div>
      <div><h4>المزيد من الأنواع</h4>{categories.slice(middle).map(c=><Link key={c.slug} href={`/shop?category=${c.slug}`}>{c.name}</Link>)}<Link href="/shop">كل السجاد</Link></div>
      <div><h4>تصفح سريع</h4><Link href="/sale">العروض</Link><Link href="/shop?filter=new">وصل حديثاً</Link><Link href="/shop?filter=best">الأكثر طلباً</Link><Link href="/shop">عرض جميع المنتجات</Link></div>
    </div>
  </details>;
}
