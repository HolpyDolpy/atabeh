'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function AdminDeleteAction({url, name, noun='العنصر', label='حذف', redirectTo, disabled=false}){
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const cancelButton=useRef(null);
  useEffect(()=>{
    if(!open)return;
    cancelButton.current?.focus();
    const onEscape=e=>{if(e.key==='Escape'&&!busy){setOpen(false);setError('')}};
    document.addEventListener('keydown',onEscape);
    return ()=>document.removeEventListener('keydown',onEscape);
  },[open,busy]);

  async function remove(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      const response=await fetch(url,{method:'POST',headers:{'x-requested-with':'fetch'}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'تعذر الحذف الآن. حاول مجدداً.');
      setOpen(false);
      if(redirectTo)router.push(redirectTo);
      else router.refresh();
    }catch(err){setError(err.message||'تعذر الحذف الآن. حاول مجدداً.');}
    finally{setBusy(false);}
  }

  function close(){if(!busy){setOpen(false);setError('');}}

  return <>
    <button type="button" className="btn btn-danger" disabled={disabled} onClick={()=>{setError('');setOpen(true)}}>{label}</button>
    {open&&createPortal(<div className="admin-delete-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="admin-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-delete-title" aria-describedby="admin-delete-description" dir="rtl">
        <div className="admin-delete-mark" aria-hidden="true">×</div>
        <h2 id="admin-delete-title">تأكيد حذف {noun}</h2>
        <p id="admin-delete-description">هل تريد حذف «{name}» نهائياً؟ لا يمكن التراجع عن هذا الإجراء.{noun==='الطلب'?' سيُحذف هذا الطلب وعناصره أيضاً.':noun==='القسم'?' ستُحذف منتجات القسم أيضاً.':' تفاصيل الطلبات السابقة ستبقى محفوظة.'}</p>
        {error&&<div className="form-error" role="alert">{error}</div>}
        <div className="admin-delete-actions">
          <button ref={cancelButton} type="button" className="btn btn-outline" onClick={close} disabled={busy}>إلغاء</button>
          <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>{busy?'جاري الحذف...':'نعم، احذف'}</button>
        </div>
      </div>
    </div>,document.body)}
  </>;
}
