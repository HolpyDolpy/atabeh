'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminImagePicker from './AdminImagePicker';
import AdminDeleteButton from './AdminDeleteButton';

export default function CategoryManageCard({category}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const router=useRouter();
  async function submit(e){
    e.preventDefault(); if(busy)return;
    const fd=new FormData(e.currentTarget); const image=String(fd.get('image')||'').trim();
    if(!String(fd.get('name')||'').trim()) return setError('اكتب اسم النوع.');
    if(!image) return setError('لا يمكن حفظ النوع بدون صورة أساسية.');
    setBusy(true);setError('');setSuccess('');
    try{const r=await fetch(`/api/admin/categories/${category.id}/update`,{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'تعذر حفظ النوع.');setSuccess('تم حفظ النوع.');router.refresh()}catch(err){setError(err.message||'تعذر الحفظ.')}finally{setBusy(false)}
  }
  return <div className="admin-card-v6"><form onSubmit={submit} noValidate data-no-global-loading="true"><div className="admin-form-grid">
    <div className="field"><label>الاسم</label><input name="name" defaultValue={category.name} disabled={busy}/></div>
    <div className="field"><label>الترتيب</label><input name="sortOrder" type="number" defaultValue={category.sortOrder} disabled={busy}/></div>
    <AdminImagePicker name="image" label="الصورة الأساسية للنوع" defaultValue={category.image||''}/>
  </div><div className="admin-checkboxes"><label><input type="checkbox" name="active" value="true" defaultChecked={category.active} disabled={busy}/> ظاهر في المتجر</label><span className="admin-badge">{category._count.products} منتج</span></div>
  {error&&<div className="form-error" role="alert">{error}</div>}{success&&<div className="notice success-notice">{success}</div>}
  <div className="admin-actions"><button className="btn btn-soft" disabled={busy}>{busy?'جاري الحفظ...':'حفظ'}</button><AdminDeleteButton endpoint={`/api/admin/categories/${category.id}/delete`} label="حذف" title="حذف النوع؟" message="سيتم حذف هذا النوع وكل المنتجات التابعة له. الطلبات القديمة ستحتفظ باسم المنتج وسعره كما كان وقت الشراء." itemName={category.name} redirectTo="/admin/categories"/></div>
  </form></div>
}
