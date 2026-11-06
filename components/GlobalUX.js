'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const SHOW_AFTER_MS = 220;
const MAX_WAIT_MS = 9000;

export default function GlobalUX(){
  const pathname=usePathname();
  const searchParams=useSearchParams();
  const routeKey=`${pathname||''}?${searchParams?.toString()||''}`;
  const [busy,setBusy]=useState(false);
  const showTimer=useRef(null);
  const safetyTimer=useRef(null);

  const end=useCallback(()=>{
    clearTimeout(showTimer.current);
    clearTimeout(safetyTimer.current);
    showTimer.current=null;
    safetyTimer.current=null;
    setBusy(false);
  },[]);

  const begin=useCallback(()=>{
    clearTimeout(showTimer.current);
    clearTimeout(safetyTimer.current);
    // Cached navigations should not flash a loading indicator.
    showTimer.current=setTimeout(()=>setBusy(true),SHOW_AFTER_MS);
    // A failed request must never leave an overlay stuck over the store.
    safetyTimer.current=setTimeout(end,MAX_WAIT_MS);
  },[end]);

  // Next App Router commits the destination URL when a navigation completes.
  // Handles both pathname changes and query-only catalog/filter navigations.
  useEffect(()=>{end()},[routeKey,end]);

  useEffect(()=>{
    function onClick(event){
      const anchor=event.target?.closest?.('a[href]');
      if(!anchor||event.defaultPrevented||event.button!==0||
        event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||
        anchor.hasAttribute('download')||
        (anchor.target&&anchor.target!=='_self'))return;

      const href=anchor.getAttribute('href')||'';
      if(!href||href.startsWith('#')||/^(mailto:|tel:|javascript:)/i.test(href))return;
      try{
        const target=new URL(anchor.href,window.location.href);
        const current=new URL(window.location.href);
        if(target.origin!==current.origin)return;
        // No overlay for same-page anchors or links to the current route.
        if(target.pathname===current.pathname&&target.search===current.search)return;
        begin();
      }catch{}
    }

    function onSubmit(event){
      const form=event.target;
      if(!(form instanceof HTMLFormElement)||
        form.dataset.noGlobalLoading==='true')return;
      // Let client-side handlers preventDefault first: their own component
      // handles async states, so a global navigation overlay is unnecessary.
      queueMicrotask(()=>{
        if(!event.defaultPrevented)begin();
      });
    }

    const onPop=()=>begin();
    const onPageShow=()=>end();

    // Capture Next Link clicks before its SPA navigation starts, but never
    // monkey-patch history.pushState / replaceState (Next owns these).
    document.addEventListener('click',onClick,true);
    document.addEventListener('submit',onSubmit,true);
    window.addEventListener('popstate',onPop);
    window.addEventListener('pageshow',onPageShow);
    return ()=>{
      document.removeEventListener('click',onClick,true);
      document.removeEventListener('submit',onSubmit,true);
      window.removeEventListener('popstate',onPop);
      window.removeEventListener('pageshow',onPageShow);
      clearTimeout(showTimer.current);
      clearTimeout(safetyTimer.current);
    };
  },[begin,end]);

  return <div className={`global-loading ${busy?'is-active':''}`} aria-hidden={!busy}>
    <div className="global-loading-bar"/>
    <span className="global-loading-status" role="status">جاري تجهيز الصفحة...</span>
  </div>;
}
