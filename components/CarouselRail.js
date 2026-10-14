'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export default function CarouselRail({children,label,kind='products'}){
  const track=useRef(null),drag=useRef(null),moved=useRef(false);
  const [state,setState]=useState({scrollable:false,progress:0,start:true,end:true});
  const update=useCallback(()=>{
    const el=track.current;if(!el)return;
    const max=Math.max(0,el.scrollWidth-el.clientWidth),position=Math.min(max,Math.abs(el.scrollLeft));
    setState({scrollable:max>4,progress:max?position/max:0,start:position<4,end:max-position<4});
  },[]);
  useEffect(()=>{
    update();const el=track.current;if(!el)return;
    const observer=new ResizeObserver(update);observer.observe(el);
    for(const child of el.children)observer.observe(child);
    return ()=>observer.disconnect();
  },[update,children]);
  function advance(direction){
    const el=track.current;if(!el)return;
    const first=el.firstElementChild;
    const step=(first?.getBoundingClientRect().width||el.clientWidth*.8)+parseFloat(getComputedStyle(el).columnGap||0);
    el.scrollBy({left:direction*step,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function down(e){if(e.pointerType!=='mouse'||e.button!==0)return;drag.current={x:e.clientX,scroll:track.current.scrollLeft};moved.current=false;}
  function move(e){if(!drag.current)return;const delta=e.clientX-drag.current.x;if(Math.abs(delta)>5){moved.current=true;track.current.scrollLeft=drag.current.scroll+delta;}}
  function up(){drag.current=null;window.setTimeout(()=>{moved.current=false},0)}
  const trackClass=kind==='categories'?'category-showcase-v7':kind==='promos'?'home-promo-grid':kind==='showcase'?'home-showcase-track-v28':'grid products products-v5';
  return <div className={`carousel-rail carousel-rail--${kind}`} aria-label={label}>
    <div ref={track} className={`carousel-track ${trackClass}`} onScroll={update} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDragStart={e=>e.preventDefault()} onClickCapture={e=>{if(moved.current){e.preventDefault();e.stopPropagation();}}} tabIndex={0} role="region" aria-label={`${label}، اسحب أو استخدم أزرار التنقل`}>{children}</div>
    {state.scrollable&&<div className="carousel-controls"><span className="carousel-progress" aria-hidden="true"><i style={{width:`${Math.max(9,state.progress*100)}%`}}/></span><div className="carousel-buttons"><button type="button" aria-label={`السابق في ${label}`} onClick={()=>advance(1)} disabled={state.start}>→</button><button type="button" aria-label={`التالي في ${label}`} onClick={()=>advance(-1)} disabled={state.end}>←</button></div></div>}
  </div>;
}
