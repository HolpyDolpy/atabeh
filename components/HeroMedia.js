'use client';

import { useEffect, useRef, useState } from 'react';

export default function HeroMedia({video,poster}){
  const source=String(video||'/videos/hero-loop.mp4');
  const isPortraitCarpet=source==='/videos/hero-carpet-topdown.mp4';
  const videoClass=`hero-full-video-v27${isPortraitCarpet?' hero-full-video-v27--portrait-carpet':''}`;
  const ref=useRef(null);
  const enabledRef=useRef(false);
  const activationQueuedRef=useRef(false);
  const userPausedRef=useRef(false);
  const wantsPlaybackRef=useRef(false);
  const [enabled,setEnabled]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [showControl,setShowControl]=useState(true);

  useEffect(()=>{
    enabledRef.current=enabled;
    if(!enabled||!ref.current)return;
    ref.current.load();
    if(wantsPlaybackRef.current&&!userPausedRef.current){
      ref.current.play().catch(()=>setPlaying(false));
    }
  },[enabled,source]);

  useEffect(()=>{
    const videoElement=ref.current;
    if(!videoElement)return;
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const slowConnection=connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType);
    // Full hero video can exceed 50 MB on phones. Show the existing poster first;
    // mobile visitors can still play the video explicitly using its control.
    const mobileViewport=window.matchMedia('(max-width: 640px)').matches;
    // The built-in clip is under 1 MB; merchant-uploaded videos can exceed 50 MB.
    // Never auto-download a large R2/legacy hero video just to open the homepage.
    const bundledLightweightClip=source==='/videos/hero-loop.mp4'||source==='/videos/hero-carpet-topdown.mp4';
    const manualOnly=reducedMotion||slowConnection||mobileViewport||!bundledLightweightClip;
    setShowControl(true);

    let idleId;
    let timerId;
    const cancelActivation=()=>{
      if(idleId!==undefined)window.cancelIdleCallback?.(idleId);
      if(timerId!==undefined)window.clearTimeout(timerId);
      idleId=undefined;
      timerId=undefined;
      activationQueuedRef.current=false;
    };
    const begin=()=>{
      if(activationQueuedRef.current)return;
      activationQueuedRef.current=true;
      wantsPlaybackRef.current=true;
      const activate=()=>{activationQueuedRef.current=false;setEnabled(true)};
      if('requestIdleCallback' in window) idleId=window.requestIdleCallback(activate,{timeout:1600});
      else timerId=window.setTimeout(activate,700);
    };
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.some(entry=>entry.isIntersecting);
      if(visible&&!enabledRef.current&&!manualOnly)begin();
      else if(!visible&&enabledRef.current)videoElement.pause();
      else if(!visible)cancelActivation();
      else if(visible&&enabledRef.current&&!userPausedRef.current)videoElement.play().catch(()=>{});
    },{rootMargin:'160px 0px'});
    observer.observe(videoElement);
    const visibility=()=>{
      if(document.hidden)videoElement.pause();
      else if(enabledRef.current&&!userPausedRef.current)videoElement.play().catch(()=>{});
    };
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      observer.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      cancelActivation();
    };
  },[source]);

  function toggle(){
    wantsPlaybackRef.current=true;
    if(!enabled){userPausedRef.current=false;setEnabled(true);return}
    if(!ref.current)return;
    if(ref.current.paused){userPausedRef.current=false;ref.current.play().catch(()=>setPlaying(false));}
    else{userPausedRef.current=true;ref.current.pause();}
  }

  return <>
    <video ref={ref} className={videoClass} muted loop playsInline preload="none" poster={poster} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} aria-label="فيديو الواجهة الرئيسية">
      {enabled&&source==='/videos/hero-loop.mp4'&&<source media="(max-width: 640px)" src="/videos/hero-loop-mobile.mp4" type="video/mp4"/>}
      {enabled&&<source src={source}/>}
    </video>
    {showControl&&<button className="hero-video-play-v29" type="button" onClick={toggle} aria-label={playing?'إيقاف فيديو الواجهة مؤقتاً':'تشغيل فيديو الواجهة'}>
      <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span>{playing?'إيقاف مؤقت':'تشغيل الفيديو'}
    </button>}
  </>;
}
