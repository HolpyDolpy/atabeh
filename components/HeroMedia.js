'use client';

import { useEffect, useRef, useState } from 'react';
import ResponsiveStoreImage from './ResponsiveStoreImage';

function getHeroSources(source){
  const clean=String(source||'').split('?')[0];
  const isBuiltIn=clean==='/media/hero-latest.mp4';
  return {
    mp4:String(source||''),
    webm:isBuiltIn?'/media/hero-latest.webm':'',
    mobile:isBuiltIn?'/media/hero-latest-720.mp4':'',
  };
}

export default function HeroMedia({video,poster}){
  const source=String(video||'');
  const sources=getHeroSources(source);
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
    // Reduced motion and save-data visitors get the poster without a video fetch.
    // Everyone else starts the small, built-in clip only once the hero is visible.
    const manualOnly=reducedMotion||slowConnection||!source;
    // A poster-only homepage must not mount an empty <video>; browsers expose
    // that element as "Unable to play media" when no hero video is configured.
    setShowControl(Boolean(source));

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
    {poster&&<ResponsiveStoreImage className="hero-poster-v27" src={poster} alt="" loading="eager" decoding="async" fetchPriority="high"/>}
    {source&&<video ref={ref} className={`hero-full-video-v27${playing?' is-playing':''}`} muted autoPlay loop playsInline preload="metadata" poster={poster} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} aria-hidden="true">
      {enabled&&<>
        {sources.mobile&&<source media="(max-width: 640px)" src={sources.mobile} type="video/mp4"/>}
        {sources.webm&&<source src={sources.webm} type="video/webm"/>}
        <source src={sources.mp4} type="video/mp4"/>
      </>}
    </video>}
    {source&&showControl&&<button className="hero-video-play-v29" type="button" onClick={toggle} aria-label={playing?'إيقاف فيديو الواجهة مؤقتاً':'تشغيل فيديو الواجهة'}>
      <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span>
    </button>}
  </>;
}
