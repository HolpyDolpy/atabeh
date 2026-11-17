'use client';

import { useState } from 'react';

export default function AdminLoginForm(){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  async function submit(event){
    event.preventDefault();
    setBusy(true);
    setError('');
    try{
      const response=await fetch('/api/auth/login',{method:'POST',body:new FormData(event.currentTarget)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){setError(data.error||'تعذر تسجيل الدخول.');return}
      window.location.assign('/admin');
    }catch{
      setError('تعذر الاتصال بالخادم. حاول مرة أخرى.');
    }finally{
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="auth-form" noValidate data-no-global-loading="true">
    <input type="hidden" name="intent" value="admin"/>
    {error&&<div className="form-error" role="alert">{error}</div>}
    <div className="field"><label htmlFor="admin-email">البريد الإلكتروني</label><input id="admin-email" type="email" name="email" autoComplete="username" required disabled={busy}/></div>
    <div className="field"><label htmlFor="admin-password">كلمة المرور</label><input id="admin-password" type="password" name="password" autoComplete="current-password" minLength={8} required disabled={busy}/></div>
    <button className="btn btn-primary auth-submit" type="submit" disabled={busy} aria-busy={busy}>{busy?'جاري الدخول...':'دخول الإدارة'}</button>
  </form>;
}
