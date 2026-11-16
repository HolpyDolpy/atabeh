'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export default function RoomViewer({ image, productName }){
  const [open,setOpen]=useState(false);
  const [angle,setAngle]=useState(0);
  const [scale,setScale]=useState(1);
  const [autoRotate,setAutoRotate]=useState(false);
  const shellRef=useRef(null);

  useEffect(()=>{
    if(!open)return undefined;
    const onKeyDown=(event)=>{
      if(event.key==='Escape')setOpen(false);
    };
    document.body.classList.add('room-viewer-open');
    document.addEventListener('keydown',onKeyDown);
    return ()=>{
      document.body.classList.remove('room-viewer-open');
      document.removeEventListener('keydown',onKeyDown);
    };
  },[open]);

  function openViewer(){
    setAngle(0);
    setScale(1);
    setAutoRotate(false);
    setOpen(true);
  }

  function closeViewer(){
    setAutoRotate(false);
    setOpen(false);
  }

  async function toggleFullscreen(){
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current?.requestFullscreen?.();
    }catch{}
  }

  return <>
    <button type="button" className="room-viewer-trigger" onClick={openViewer} aria-haspopup="dialog" aria-label={`فتح معاينة 3D لـ ${productName}`}>
      <Icon name="home" size={18}/>
      <span>عرض في الغرفة 3D</span>
    </button>
    {open&&<div className="room-viewer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)closeViewer()}}>
      <div ref={shellRef} className="room-viewer-shell" role="dialog" aria-modal="true" aria-labelledby="room-viewer-title">
        <header className="room-viewer-header">
          <div className="room-viewer-title"><span>معاينة بصرية خفيفة</span><strong id="room-viewer-title">{productName} في الغرفة</strong></div>
          <button type="button" className="room-viewer-close" onClick={closeViewer} aria-label="إغلاق المعاينة">×</button>
        </header>
        <div className="room-viewer-stage" aria-label={`معاينة ${productName} في غرفة`}>
          <div className="room-viewer-wall" aria-hidden="true"/>
          <div className="room-viewer-window" aria-hidden="true"/>
          <div className="room-viewer-sofa" aria-hidden="true"/>
          <div className="room-viewer-floor" aria-hidden="true"/>
          <div className="room-viewer-rug-shadow" aria-hidden="true"/>
          <div className={`room-viewer-rug ${autoRotate?'is-auto':''}`} style={{'--room-angle':`${angle}deg`,'--room-scale':scale}}>
            <img src={image} alt={`سجادة ${productName} داخل الغرفة`} loading="eager" decoding="async"/>
          </div>
          <span className="room-viewer-hint">حرّك العرض بالأزرار لتقريب الصورة وتدويرها</span>
        </div>
        <div className="room-viewer-toolbar" aria-label="أدوات المعاينة">
          <button type="button" onClick={()=>{setAngle(0);setScale(1);setAutoRotate(false)}}>إعادة الضبط</button>
          <button type="button" onClick={()=>setAutoRotate(value=>!value)} aria-pressed={autoRotate}>دوران تلقائي</button>
          <button type="button" onClick={()=>setAngle(value=>value-8)} aria-label="دوران يسار">↶</button>
          <button type="button" onClick={()=>setScale(value=>clamp(Number((value-.1).toFixed(2)),.72,1.35))} aria-label="تصغير">−</button>
          <button type="button" onClick={()=>setScale(value=>clamp(Number((value+.1).toFixed(2)),.72,1.35))} aria-label="تكبير">＋</button>
          <button type="button" onClick={()=>setAngle(value=>value+8)} aria-label="دوران يمين">↷</button>
          <button type="button" onClick={toggleFullscreen}>ملء الشاشة</button>
        </div>
      </div>
    </div>}
  </>;
}
