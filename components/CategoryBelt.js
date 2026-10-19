'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

export default function CategoryBelt({categories=[]}){
  const railRef=useRef(null);
  const [state,setState]=useState({overflow:false,canLeft:false,canRight:false});

  function update(){
    const el=railRef.current;
    if(!el) return;
    const max=Math.max(0,el.scrollWidth-el.clientWidth);
    const left=Math.max(0,el.scrollLeft);
    setState({
      overflow:max>8,
      canLeft:left>6,
      canRight:left<max-6,
    });
  }

  useEffect(()=>{
    const el=railRef.current;
    if(!el) return;
    update();
    const ro=new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize',update);
    el.addEventListener('scroll',update,{passive:true});
    return ()=>{
      ro.disconnect();
      window.removeEventListener('resize',update);
      el.removeEventListener('scroll',update);
    };
  },[categories.length]);

  function move(direction){
    const el=railRef.current;
    if(!el) return;
    const amount=Math.max(180,Math.round(el.clientWidth*.72));
    el.scrollBy({left:direction*amount,behavior:'smooth'});
  }

  if(!categories.length) return null;

  return <div className="category-belt" aria-label="أنواع السجاد">
    {state.overflow?<button type="button" className="category-belt-arrow category-belt-arrow--left" onClick={()=>move(-1)} disabled={!state.canLeft} aria-label="عرض الأنواع السابقة"><Icon name="chevron" size={16}/></button>:null}
    <div className="category-belt-rail" ref={railRef}>
      {categories.map(c=><Link prefetch={false} key={c.slug} href={`/shop?category=${encodeURIComponent(c.slug)}`}>{c.name}</Link>)}
    </div>
    {state.overflow?<button type="button" className="category-belt-arrow category-belt-arrow--right" onClick={()=>move(1)} disabled={!state.canRight} aria-label="عرض المزيد من الأنواع"><Icon name="chevron" size={16}/></button>:null}
  </div>;
}
