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

export default function CustomSizeSettingsForm({productId,config}){
  const [enabled,setEnabled]=useState(config.enabled),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const router=useRouter();
  async function submit(event){
    event.preventDefault();if(busy)return;
    const fd=new FormData(event.currentTarget);
    const values={minWidth:Number(fd.get('customSizeMinWidth')),maxWidth:Number(fd.get('customSizeMaxWidth')),minLength:Number(fd.get('customSizeMinLength')),maxLength:Number(fd.get('customSizeMaxLength'))};
    const problem=enabled?validate(values):'';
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
    <label><input type="checkbox" name="customSizeEnabled" value="true" checked={enabled} onChange={e=>{setEnabled(e.target.checked);setError('');setSuccess('')}} disabled={busy}/> السماح للزبون بقياس خاص</label>
    <div className="admin-form-grid">
      <div className="field"><label>أقل عرض (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="20" name="customSizeMinWidth" defaultValue={config.minWidth} disabled={busy}/></div>
      <div className="field"><label>أكبر عرض (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="20" name="customSizeMaxWidth" defaultValue={config.maxWidth} disabled={busy}/><span className="small">الحد الأعلى 20 م</span></div>
      <div className="field"><label>أقل طول (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="50" name="customSizeMinLength" defaultValue={config.minLength} disabled={busy}/></div>
      <div className="field"><label>أكبر طول (م)</label><input type="number" inputMode="decimal" step="0.01" min="0.01" max="50" name="customSizeMaxLength" defaultValue={config.maxLength} disabled={busy}/><span className="small">الحد الأعلى 50 م</span></div>
    </div>
    {error&&<div className="form-error" role="alert">{error}</div>}
    {success&&<div className="notice success-notice" role="status">{success}</div>}
    <button className="btn btn-primary" disabled={busy}>{busy?'جاري الحفظ...':'حفظ إعداد القياس الخاص'}</button>
  </form>;
}
