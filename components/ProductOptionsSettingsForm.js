'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ProductOptionsSettingsForm({productId,config,simpleStock}){
  const [simpleProductEnabled,setSimpleProductEnabled]=useState(config.simpleProductEnabled),[patternEnabled,setPatternEnabled]=useState(config.patternEnabled),[thicknessEnabled,setThicknessEnabled]=useState(config.thicknessEnabled),[rows,setRows]=useState(config.thicknesses.length?config.thicknesses:[{label:'',price:''}]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const router=useRouter();
  function update(index,key,value){setRows(current=>current.map((row,i)=>i===index?{...row,[key]:value}:row));setError('');setSuccess('')}
  async function submit(event){
    event.preventDefault();if(busy)return;
    const thicknesses=rows.filter(x=>String(x.label||'').trim()||String(x.price??'').trim()).map(x=>({label:String(x.label||'').trim(),price:Number(x.price)}));
    if(thicknessEnabled&&!thicknesses.length){setError('أضف سماكة واحدة على الأقل مع سعرها.');return}
    if(thicknessEnabled&&thicknesses.some(x=>!x.label||!Number.isFinite(x.price)||x.price<0)){setError('كل سماكة تحتاج اسماً وسعراً صحيحاً للمتر المربع.');return}
    if(new Set(thicknesses.map(x=>x.label)).size!==thicknesses.length){setError('لا يمكن تكرار اسم السماكة.');return}
    const stock=Number(new FormData(event.currentTarget).get('simpleStock'));
    if(simpleProductEnabled&&(!Number.isInteger(stock)||stock<0)){setError('أدخل مخزوناً صحيحاً للمنتج البسيط.');return}
    const fd=new FormData();fd.set('simpleProductEnabled',String(simpleProductEnabled));fd.set('simpleStock',String(stock));fd.set('patternEnabled',String(patternEnabled));fd.set('thicknessEnabled',String(thicknessEnabled));fd.set('thicknesses',JSON.stringify(thicknesses));
    setBusy(true);setError('');setSuccess('');
    try{const response=await fetch(`/api/admin/products/${productId}/options`,{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'تعذر حفظ خيارات الزبون.');setSuccess('تم حفظ خيارات الزبون.');router.refresh()}catch(err){setError(err?.message||'تعذر الحفظ.')}finally{setBusy(false)}
  }
  return <form onSubmit={submit} noValidate data-no-global-loading="true">
    <div className="simple-product-setting"><label><input type="checkbox" checked={simpleProductEnabled} onChange={e=>{setSimpleProductEnabled(e.target.checked);setError('');setSuccess('')}} disabled={busy}/> منتج بسيط — لا يحتاج إضافة سجادة فرعية</label><p className="small">يعرض قياسات مرنة مباشرة ويستخدم صورة المنتج وسعره الأساسي. ينشئ النظام خياراً داخلياً تلقائياً للطلبات والمخزون.</p>{simpleProductEnabled&&<div className="field"><label>المخزون المتاح</label><input type="number" min="0" step="1" name="simpleStock" defaultValue={simpleStock}/></div>}</div>
    <div className="admin-checkboxes"><label><input type="checkbox" checked={patternEnabled} onChange={e=>setPatternEnabled(e.target.checked)} disabled={busy||simpleProductEnabled}/> إظهار اختيار النقشة للزبون</label><label><input type="checkbox" checked={thicknessEnabled} onChange={e=>setThicknessEnabled(e.target.checked)} disabled={busy}/> تفعيل اختيار السماكة</label></div>
    {thicknessEnabled&&<div className="thickness-admin-list"><p className="small">اكتب كل سماكة وسعرها للمتر المربع. هذا السعر يحل محل سعر المنتج عند اختيارها.</p>{rows.map((row,index)=><div className="thickness-admin-row" key={index}><div className="field"><label>السماكة</label><input value={row.label} onChange={e=>update(index,'label',e.target.value)} placeholder="مثال: 8 ملم" disabled={busy}/></div><div className="field"><label>السعر (₪/م²)</label><input type="number" min="0" step="0.01" value={row.price} onChange={e=>update(index,'price',e.target.value)} disabled={busy}/></div><button type="button" className="btn btn-outline" onClick={()=>setRows(current=>current.filter((_,i)=>i!==index))} disabled={busy||rows.length===1}>حذف</button></div>)}<button type="button" className="btn btn-soft" onClick={()=>setRows(current=>[...current,{label:'',price:''}])} disabled={busy||rows.length>=20}>إضافة سماكة</button></div>}
    {error&&<div className="form-error" role="alert">{error}</div>}{success&&<div className="notice success-notice" role="status">{success}</div>}
    <button className="btn btn-primary" disabled={busy}>{busy?'جاري الحفظ...':'حفظ خيارات الزبون'}</button>
  </form>;
}
