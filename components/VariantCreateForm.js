'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminImagePicker from './AdminImagePicker';

const COMMON_SIZES = [
  ['0.80x1.50','80 × 150 سم'],
  ['1.00x2.00','100 × 200 سم'],
  ['1.20x1.80','120 × 180 سم'],
  ['1.40x2.00','140 × 200 سم'],
  ['1.50x1.50','150 × 150 سم'],
  ['1.60x2.30','160 × 230 سم'],
  ['2.00x2.90','200 × 290 سم'],
  ['2.00x3.00','200 × 300 سم'],
  ['2.40x3.30','240 × 330 سم'],
  ['2.80x3.80','280 × 380 سم'],
  ['3.00x4.00','300 × 400 سم']
];

export default function VariantCreateForm({ productId, basePrice }) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [success,setSuccess]=useState('');
  const [selected,setSelected]=useState([]);
  const [customSize,setCustomSize]=useState('');
  const [pickerKey,setPickerKey]=useState(0);
  const router=useRouter();

  const selectedSet=useMemo(()=>new Set(selected),[selected]);
  function toggleSize(value){setSelected(v=>v.includes(value)?v.filter(x=>x!==value):[...v,value]);setError('')}
  function addCustom(){const value=customSize.trim();if(!value)return; if(!/^\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?$/i.test(value)){setError('اكتب المقاس مثل 1.70x2.40');return}const normalized=value.replace('×','x').replace(/\s+/g,'');setSelected(v=>v.includes(normalized)?v:[...v,normalized]);setCustomSize('');setError('')}

  async function submit(e){
    e.preventDefault(); if(busy)return;
    if(selected.length===0){setError('اختر مقاساً واحداً على الأقل.');return}
    const form=e.currentTarget, fd=new FormData(form);
    fd.delete('sizes'); selected.forEach(size=>fd.append('sizes',size));
    const color=String(fd.get('color')||'').trim(); const image=String(fd.get('image')||'').trim();
    if(!color){setError('اكتب اسم اللون لهذه السجادة.');return}
    if(!image){setError('أضف صورة لهذه السجادة / اللون والنقشة.');return}
    setBusy(true);setError('');setSuccess('');
    try{
      const r=await fetch(`/api/admin/products/${productId}/variants`,{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});
      const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.error||'تعذر إضافة السجادة.');
      form.reset(); setSelected([]); setCustomSize(''); setPickerKey(k=>k+1);
      setSuccess(`تمت إضافة السجادة مع ${d.count||selected.length} مقاس/مقاسات.`); router.refresh();
    }catch(err){setError(err?.message||'تعذر الإضافة.')}finally{setBusy(false)}
  }

  return <form onSubmit={submit} noValidate data-no-global-loading="true" className="carpet-branch-form">
    <div className="admin-step-banner"><b>السجادة الفرعية</b><span>اختر اللون + النقشة مرة واحدة، ارفع صورتها، ثم علّم كل المقاسات المتوفرة لها.</span></div>
    <div className="admin-form-grid">
      <div className="field"><label>اسم اللون *</label><input name="color" placeholder="مثال: بيج / رمادي / كحلي" disabled={busy}/></div>
      <div className="field color-picker-field"><label>لون الدائرة للزبون</label><input type="color" name="colorHex" defaultValue="#c9b99b" disabled={busy}/><span className="small">يظهر كلون دائري في صفحة المنتج.</span></div>
      <div className="field full"><label>النقشة</label><input name="pattern" placeholder="مثال: كلاسيك 01 — اتركها فارغة إذا لا توجد نقشة خاصة" disabled={busy}/><span className="small">يمكنك إضافة سجادتين بنفس اللون ولكن بنقشتين مختلفتين، وسيعاملها الموقع كصورتين مختلفتين.</span></div>
      <AdminImagePicker key={`main-${pickerKey}`} name="image" label="صورة هذه السجادة (اللون + النقشة) *" required/>
      <AdminImagePicker key={`detail-${pickerKey}`} name="detailImage" label="صورة مقرّبة للتفاصيل — اختيارية"/>
      <div className="field full"><label>المقاسات المتوفرة *</label><div className="size-chip-grid">{COMMON_SIZES.map(([value,label])=><button type="button" key={value} className={`size-admin-chip ${selectedSet.has(value)?'selected':''}`} onClick={()=>toggleSize(value)} disabled={busy}><span className="size-check">{selectedSet.has(value)?'✓':'+'}</span><b>{label}</b></button>)}</div>
        <div className="custom-size-row"><input value={customSize} onChange={e=>setCustomSize(e.target.value)} placeholder="مقاس آخر، مثال 1.70x2.40" disabled={busy}/><button className="btn btn-soft" type="button" onClick={addCustom} disabled={busy}>إضافة المقاس</button></div>
        {selected.length>0&&<div className="selected-size-summary"><b>المقاسات المختارة:</b>{selected.map(s=><button type="button" key={s} onClick={()=>toggleSize(s)}>{s} ×</button>)}</div>}
      </div>
      <div className="field"><label>المخزون لكل مقاس</label><input type="number" min="0" name="stock" defaultValue="1" disabled={busy}/><span className="small">سيُطبّق الرقم نفسه مبدئياً على كل المقاسات المختارة، ويمكن تعديله لاحقاً.</span></div>
      <div className="field"><label>السعر</label><div className="readonly-price">{Number(basePrice).toFixed(2)} ₪ / م²</div><span className="small">يُستخدم سعر المنتج الأساسي تلقائياً، فلا تحتاج لإعادة كتابته لكل مقاس.</span></div>
    </div>
    {error&&<div className="form-error" role="alert">{error}</div>}{success&&<div className="notice success-notice">{success}</div>}
    <button className="btn btn-primary" disabled={busy}>{busy?'جاري إضافة السجادة والمقاسات...':'إضافة السجادة بكل المقاسات المختارة'}</button>
  </form>
}
