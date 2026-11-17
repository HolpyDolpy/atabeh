'use client';

const ALLOWED=new Set(['add_to_cart','whatsapp_click','checkout_start','order_placed','search','filter_use','room_preview_open','sale_card_click']);

export function trackEvent(name,properties={}){
  if(typeof window==='undefined'||!ALLOWED.has(name))return;
  const clean=Object.fromEntries(Object.entries(properties).filter(([,value])=>['string','number','boolean'].includes(typeof value)).slice(0,12));
  if(window.zaraz?.track)void window.zaraz.track(name,clean);
  else (window.atabehAnalyticsQueue||(window.atabehAnalyticsQueue=[])).push([name,clean]);
}
