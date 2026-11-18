'use client';

import { useEffect, useRef, useState } from 'react';

function isVercelBlobVideo(value){
  return /^https:\/\/[^/]+\.(?:public\.)?blob\.vercel-storage\.com\//i.test(String(value||''));
}

export default function HeroMedia({video,poster}){
  const source=String(video||'/videos/hero-loop.mp4');
  const isPortraitCarpet=source==='/videos/hero-carpet-topdown.mp4';
  const videoClass=`hero-full-video-v27${isPortraitCarpet?' hero-full-video-v27--portrait-carpet':''}`;
  const deferred=isVercelBlobVideo(source);
  const ref=useRef(null);
  const [started,setStarted]=useState(false);
  const [playing,setPlaying]=useState(false);

  useEffect(()=>{
    if(!deferred||!started||!ref.current)return;
    ref.current.load();
    ref.current.play().catch(()=>setPlaying(false));
  },[deferred,started,source]);

  if(!deferred){
    return <video className={videoClass} autoPlay muted loop playsInline preload="none" poster={poster} aria-hidden="true">
      {source==='/videos/hero-loop.mp4'&&<source media="(max-width: 640px)" src="/videos/hero-loop-mobile.mp4" type="video/mp4"/>}
      <source src={source}/>
    </video>;
  }

  function toggle(){
    if(!started){setStarted(true);return}
    if(!ref.current)return;
    if(ref.current.paused)ref.current.play().catch(()=>setPlaying(false));
    else ref.current.pause();
  }

  return <>
    <video ref={ref} className={videoClass} muted loop playsInline preload="none" poster={poster} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} aria-label="فيديو الواجهة الرئيسية">
      {started&&<source src={source}/>} 
    </video>
    <button className="hero-video-play-v29" type="button" onClick={toggle} aria-label={playing?'إيقاف فيديو الواجهة مؤقتاً':'تشغيل فيديو الواجهة'}>
      <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span>{playing?'إيقاف مؤقت':'تشغيل الفيديو'}
    </button>
  </>;
}
