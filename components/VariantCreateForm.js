'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminImagePicker from './AdminImagePicker';
const sizes=['0.80x1.50','1.00x2.00','1.20x1.80','1.40x2.00','1.60x2.30','2.00x3.00','2.40x3.30','2.50x3.50','3.00x4.00'];
export default function VariantCreateForm({productId,basePrice}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(''),[custom,setCustom]=useState(false),[pickerKey,setPickerKey]=useState(0);const router=useRouter();
 async function submit(e){e.preventDefault();if(busy)return;const form=e.currentTarget,fd=new FormData(form);const size=custom?String(fd.get('customSize')||'').trim():String(fd.get('sizePreset')||'').trim();fd.set('size',size);setBusy(true);setError('');setSuccess('');try{const r=await fetch(`/api/admin/products/${productId}/variants`,{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'تعذر إضافة الخيار.');form.reset();setCustom(false);setPickerKey(k=>k+1);setSuccess('تمت إضافة الخيار.');router.refresh()}catch(err){setError(err.message||'تعذر الإضافة.')}finally{setBusy(false)}}
 return <form onSubmit={submit} noValidate data-no-global-loading="true"><div className="admin-form-grid">
  <div className="field"><label>المقاس</label><select name="sizePreset" onChange={e=>setCustom(e.target.value==='__custom')} disabled={busy}><option value="">اختر المقاس</option>{sizes.map(s=><option key={s} value={s}>{s} متر</option>)}<option value="__custom">مقاس آخر...</option></select>{custom&&<input name="customSize" placeholder="مثال: 1.70x2.40" style={{marginTop:8}}/>}</div>
  <div className="field"><label>اسم اللون</label><input name="color" placeholder="مثال: بيج" disabled={busy}/></div>
  <div className="field color-picker-field"><label>لون الدائرة</label><input type="color" name="colorHex" defaultValue="#c9b99b" disabled={busy}/><span className="small">هذا اللون يظهر كدائرة للزبون.</span></div>
  <div className="field"><label>النقشة</label><input name="pattern" placeholder="مثال: كلاسيك" disabled={busy}/></div>
  <AdminImagePicker key={pickerKey} name="image" label="صورة اللون / النقشة — مطلوبة أول مرة فقط"/>
  <div className="field"><label>سعر المتر المربع</label><input type="number" step="0.01" min="0" name="price" defaultValue={Number(basePrice)} disabled={busy}/></div>
  <div className="field"><label>المخزون</label><input type="number" min="0" name="stock" defaultValue="0" disabled={busy}/></div>
 </div><p className="small">عند إضافة مقاس آخر لنفس اللون والنقشة يمكنك ترك الصورة فارغة؛ سيستخدم النظام نفس الصورة تلقائياً.</p>{error&&<div className="form-error" role="alert">{error}</div>}{success&&<div className="notice success-notice">{success}</div>}<button className="btn btn-primary" disabled={busy}>{busy?'جاري الإضافة...':'إضافة الخيار'}</button></form>
}
