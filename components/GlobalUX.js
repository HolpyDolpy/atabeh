'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import StoreImage from './StoreImage';

const SHOW_AFTER_MS = 220;
const MAX_WAIT_MS = 9000;

export default function GlobalUX(){
  const pathname=usePathname();
  const searchParams=useSearchParams();
  const routeKey=`${pathname||''}?${searchParams?.toString()||''}`;
  const [busy,setBusy]=useState(false);
  const [label,setLabel]=useState('جاري فتح الصفحة...');
  const showTimer=useRef(null);
  const safetyTimer=useRef(null);

  const end=useCallback(()=>{
    clearTimeout(showTimer.current);
    clearTimeout(safetyTimer.current);
    showTimer.current=null;
    safetyTimer.current=null;
    setBusy(false);
  },[]);

  const begin=useCallback((message='جاري تجهيز الصفحة...')=>{
    clearTimeout(showTimer.current);
    clearTimeout(safetyTimer.current);
    setLabel(message);
    // Already-cached navigation shouldn't flash a blocking loading panel.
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
        if(!event.defaultPrevented)begin('جاري تطبيق طلبك...');
      });
    }

    const onPop=()=>begin('جاري الرجوع...');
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

  // While the overlay is genuinely visible, do not allow scrolling/interacting
  // with the outgoing page; restore the original scroll behavior immediately.
  useEffect(()=>{
    if(!busy)return;
    const root=document.documentElement;
    const previous=root.style.overflow;
    root.style.overflow='hidden';
    return ()=>{root.style.overflow=previous};
  },[busy]);

  return <div className={`global-loading ${busy?'is-active':''}`}
    style={{pointerEvents:busy?'auto':'none'}}
    aria-live="polite" aria-hidden={!busy}>
    <div className="global-loading-bar"/>
    <div className="global-loading-panel" role="status">
      <div className="loading-brand-row"><StoreImage src="/images/logo.webp" alt="" width={64} height={42} sizes="64px" quality={70} style={{width:64,height:42,objectFit:"contain"}}/><div>
        <b>{label}</b><span>لحظات ونجهز لك المحتوى</span>
      </div></div>
      <div className="loading-skeleton-row"><i/><i/><i/></div>
    </div>
  </div>;
}
