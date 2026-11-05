'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './Icons';

export default function HeaderAccount(){
  const [session,setSession]=useState(null);

  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/auth/session',{cache:'no-store',signal:controller.signal})
      .then(response=>response.ok?response.json():null)
      .then(data=>{if(data)setSession(data)})
      .catch(()=>{});
    return ()=>controller.abort();
  },[]);

  const signedIn=Boolean(session?.authenticated);
  return <>
    {session?.role==='ADMIN' && <Link className="icon-link admin-only-link" href="/admin" aria-label="الإدارة"><Icon name="grid"/><span>الإدارة</span></Link>}
    <Link className="icon-link" href={signedIn?'/account':'/login'} aria-label={signedIn?'حسابي':'تسجيل الدخول'}><Icon name="user"/><span>{signedIn?'حسابي':'دخول'}</span></Link>
  </>;
}

export function HeaderAccountFallback(){
  return <Link className="icon-link" href="/login" aria-label="تسجيل الدخول"><Icon name="user"/><span>دخول</span></Link>;
}
