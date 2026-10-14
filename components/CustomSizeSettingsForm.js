'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

function validate(values){
  const {minWidth,maxWidth,minLength,maxLength}=values;
  if(![minWidth,maxWidth,minLength,maxLength].every(Number.isFinite))return 'اكتب رقماً صحيحاً في جميع حقول القياس.';
  if(minWidth<=0||minLength<=0)return 'أقل عرض وأقل طول يجب أن يكونا أكبر من صفر.';
  if(maxWidth<minWidth)return 'أكبر عرض يجب أن يكون مساوياً لأقل عرض أو أكبر منه.';
  if(maxLength<minLength)return 'أكبر طول يجب أن يكون مساوياً لأقل طول أو أكبر منه.';
  if(maxWidth>20)return 'أكبر عرض مسموح هو 20 متراً.';
  if(maxLength>50)return 'أكبر طول مسموح هو 50 متراً.';
  return '';
}

export default function CustomSizeSettingsForm({productId,config,requiredBySimpleProduct=false}){
  const [enabled,setEnabled]=useState(config.enabled),[widthMode,setWidthMode]=useState(config.widthMode||'flexible'),[lengthMode,setLengthMode]=useState(config.lengthMode||'flexible'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const router=useRouter();
  async function submit(event){
    event.preventDefault();if(busy)return;
    const fd=new FormData(event.currentTarget);
    const values={minWidth:Number(fd.get('customSizeMinWidth')),maxWidth:Number(fd.get('customSizeMaxWidth')),minLength:Number(fd.get('customSizeMinLength')),maxLength:Number(fd.get('customSizeMaxLength'))};
    const fixedWidth=Number(fd.get('customSizeFixedWidth')),fixedLength=Number(fd.get('customSizeFixedLength'));
    let problem=enabled?validate(values):'';
    if(enabled&&widthMode==='fixed'&&(!Number.isFinite(fixedWidth)||fixedWidth<=0||fixedWidth>20))problem='العرض الثابت يجب أن يكون أكبر من صفر ولا يزيد عن 20 متراً.';
    if(enabled&&lengthMode==='fixed'&&(!Number.isFinite(fixedLength)||fixedLength<=0||fixedLength>50))problem='الطول الثابت يجب أن يكون أكبر من صفر ولا يزيد عن 50 متراً.';
    if(problem){setError(problem);setSuccess('');return}
    setBusy(true);setError('');setSuccess('');
    try{
      const response=await fetch(`/api/admin/products/${productId}/custom-size`,{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'تعذر حفظ إعدادات القياس الخاص.');
      setSuccess(enabled?'تم حفظ حدود القياس الخاص.':'تم إيقاف القياس الخاص لهذا المنتج.');
      router.refresh();
    }catch(err){setError(err?.message||'تعذر حفظ إعدادات القياس الخاص. حاول مرة أخرى.')}finally{setBusy(false)}
  }
  return <form onSubmit={submit} noValidate data-no-global-loading="true">
    {requiredBySimpleProduct&&<input type="hidden" name="customSizeEnabled" value="true"/>}<label><input type="checkbox" name={requiredBySimpleProduct?undefined:'customSizeEnabled'} value="true" checked={enabled} onChange={e=>{setEnabled(e.target.checked);setError('');setSuccess('')}} disabled={busy||requiredBySimpleProduct}/> السماح للزبون بقياس خاص</label>{requiredBySimpleProduct&&<p className="small">القياس الخاص مطلوب ما دام وضع «المنتج البسيط» مفعّلاً.</p>}
    <input type="hidden" name="customSizeWidthMode" value={widthMode}/><input type="hidden" name="customSizeLengthMode" value={lengthMode}/>
    <div className="dimension-mode-grid">
      <fieldset><legend>العرض</legend><label><input type="radio" checked={widthMode==='flexible'} onChange={()=>setWidthMode('flexible')} disabled={busy}/> يكتبه الزبون</label><label><input type="radio" checked={widthMode==='fixed'} onChange={()=>setWidthMode('fixed')} disabled={busy}/> ثابت من الإدارة</label>{widthMode==='fixed'&&<div className="field"><label>العرض الثابت (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="20" name="customSizeFixedWidth" defaultValue={config.fixedWidth}/></div>}</fieldset>
      <fieldset><legend>الطول</legend><label><input type="radio" checked={lengthMode==='flexible'} onChange={()=>setLengthMode('flexible')} disabled={busy}/> يكتبه الزبون</label><label><input type="radio" checked={lengthMode==='fixed'} onChange={()=>setLengthMode('fixed')} disabled={busy}/> ثابت من الإدارة</label>{lengthMode==='fixed'&&<div className="field"><label>الطول الثابت (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="50" name="customSizeFixedLength" defaultValue={config.fixedLength}/></div>}</fieldset>
    </div>
    <div className="admin-form-grid">
      <div className="field"><label>أقل عرض مرن (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="20" name="customSizeMinWidth" defaultValue={config.minWidth} disabled={busy}/></div>
      <div className="field"><label>أكبر عرض مرن (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="20" name="customSizeMaxWidth" defaultValue={config.maxWidth} disabled={busy}/></div>
      <div className="field"><label>أقل طول مرن (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="50" name="customSizeMinLength" defaultValue={config.minLength} disabled={busy}/></div>
      <div className="field"><label>أكبر طول مرن (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="50" name="customSizeMaxLength" defaultValue={config.maxLength} disabled={busy}/></div>
    </div>
    {error&&<div className="form-error" role="alert">{error}</div>}
    {success&&<div className="notice success-notice" role="status">{success}</div>}
    <button className="btn btn-primary" disabled={busy}>{busy?'جاري الحفظ...':'حفظ إعداد القياس الخاص'}</button>
  </form>;
}
