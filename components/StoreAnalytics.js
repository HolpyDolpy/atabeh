'use client';
import Script from 'next/script';
import { useEffect } from 'react';
import { trackEvent } from '../lib/analytics';

export default function StoreAnalytics({token=''}){
 useEffect(()=>{
  const flush=()=>{if(!window.zaraz?.track)return;for(const [name,properties] of window.atabehAnalyticsQueue||[])void window.zaraz.track(name,properties);window.atabehAnalyticsQueue=[]};
  const click=event=>{const element=event.target.closest?.('[data-analytics-event]');if(!element)return;trackEvent(element.dataset.analyticsEvent,{label:element.dataset.analyticsLabel||'',href:element.getAttribute('href')||''})};
  const submit=event=>{const form=event.target;if(!(form instanceof HTMLFormElement))return;const data=new FormData(form),query=String(data.get('q')||'').trim();if(query)trackEvent('search',{query});if(['category','filter','size','pattern','sort'].some(key=>String(data.get(key)||'')))trackEvent('filter_use',{category:String(data.get('category')||''),filter:String(data.get('filter')||''),size:String(data.get('size')||''),pattern:String(data.get('pattern')||''),sort:String(data.get('sort')||'')})};
  document.addEventListener('click',click);document.addEventListener('submit',submit);const timer=setInterval(flush,2000);flush();return()=>{document.removeEventListener('click',click);document.removeEventListener('submit',submit);clearInterval(timer)};
 },[]);
 return token?<Script id="cloudflare-web-analytics" src="https://static.cloudflareinsights.com/beacon.min.js" strategy="lazyOnload" data-cf-beacon={JSON.stringify({token})}/>:null;
}
