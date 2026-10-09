'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminDeleteButton({
  endpoint,
  label='حذف',
  title='تأكيد الحذف',
  message='هل أنت متأكد أنك تريد الحذف نهائياً؟',
  itemName='',
  redirectTo='',
  className='btn btn-danger'
}){
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const router=useRouter();

  async function remove(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'x-requested-with':'fetch'}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'تعذر الحذف. حاول مرة أخرى.');
      setOpen(false);
      const target=data.redirect||redirectTo;
      if(target){router.push(target);router.refresh()}else{router.refresh()}
    }catch(err){
      setError(err?.message||'تعذر الحذف. حاول مرة أخرى.');
    }finally{setBusy(false)}
  }

  return <>
    <button type="button" className={className} onClick={()=>{setError('');setOpen(true)}} disabled={busy}>{label}</button>
    {open&&<div className="admin-confirm-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setOpen(false)}}>
      <div className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-delete-title" aria-describedby="admin-delete-message">
        <div className="admin-confirm-icon" aria-hidden="true">!</div>
        <h3 id="admin-delete-title">{title}</h3>
        <p id="admin-delete-message">{message}</p>
        {itemName&&<div className="admin-confirm-item">{itemName}</div>}
        <div className="admin-confirm-warning">الحذف نهائي ولا يمكن التراجع عنه.</div>
        {error&&<div className="form-error admin-confirm-error" role="alert">{error}</div>}
        <div className="admin-confirm-actions">
          <button type="button" className="btn btn-soft" onClick={()=>setOpen(false)} disabled={busy}>إلغاء</button>
          <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>{busy?'جاري الحذف...':'نعم، احذف نهائياً'}</button>
        </div>
      </div>
    </div>}
  </>;
}
