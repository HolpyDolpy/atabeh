'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

export default function CategoryBelt({categories=[]}){
  const railRef=useRef(null);
  const [canPrev,setCanPrev]=useState(false);
  const [canNext,setCanNext]=useState(false);

  function update(){
    const el=railRef.current;
    if(!el) return;
    const max=Math.max(0,el.scrollWidth-el.clientWidth);
    // In RTL browsers scrollLeft behavior differs, so use normalized absolute position.
    const pos=Math.abs(el.scrollLeft);
    setCanPrev(pos>6);
    setCanNext(pos<max-6);
  }

  useEffect(()=>{
    const el=railRef.current;
    if(!el) return;
    update();
    const ro=new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize',update);
    el.addEventListener('scroll',update,{passive:true});
    return ()=>{ro.disconnect();window.removeEventListener('resize',update);el.removeEventListener('scroll',update)};
  },[categories.length]);

  function move(direction){
    const el=railRef.current;
    if(!el) return;
    const amount=Math.max(220,Math.round(el.clientWidth*.65));
    el.scrollBy({left:direction*amount,behavior:'smooth'});
    window.setTimeout(update,350);
  }

  if(!categories.length) return null;

  return <div className="category-belt" aria-label="أنواع السجاد">
    {canPrev?<button type="button" className="category-belt-arrow category-belt-arrow--prev" onClick={()=>move(1)} aria-label="عرض الأنواع السابقة"><Icon name="chevron" size={17}/></button>:null}
    <div className="category-belt-rail" ref={railRef}>
      {categories.map(c=><Link key={c.slug} href={`/shop?category=${encodeURIComponent(c.slug)}`}>{c.name}</Link>)}
    </div>
    {canNext?<button type="button" className="category-belt-arrow category-belt-arrow--next" onClick={()=>move(-1)} aria-label="عرض المزيد من الأنواع"><Icon name="chevron" size={17}/></button>:null}
  </div>;
}
