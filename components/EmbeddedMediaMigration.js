'use client';

import { useState } from 'react';

export default function EmbeddedMediaMigration(){
  const [busy,setBusy]=useState(false);
  const [migrated,setMigrated]=useState(0);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  async function start(){
    setBusy(true);setMigrated(0);setMessage('جاري البحث عن الصور القديمة...');setError('');
    let completed=0;
    try{
      for(let attempt=0;attempt<1000;attempt++){
        const response=await fetch('/api/admin/media/migrate',{method:'POST'});
        const json=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(json.error||'تعذر نقل الصور القديمة.');
        if(json.done){setMessage(completed?`تم نقل ${completed} صورة. لم تعد صور المنتجات تمر عبر خادم الموقع.`:'كل الصور محفوظة بالفعل في التخزين السريع.');return}
        if(json.migrated){completed+=1;setMigrated(completed);setMessage(`تم نقل ${completed} صورة${json.label?` — ${json.label}`:''}`)}
      }
      throw new Error('عدد الصور كبير جداً لإكماله في جلسة واحدة. اضغط الزر مرة أخرى للمتابعة.');
    }catch(e){setError(e?.message||'تعذر نقل الصور القديمة.');}
    finally{setBusy(false)}
  }

  return <div className="admin-card-v6 media-migration-card">
    <h2>تقليل Fast Origin Transfer</h2>
    <p>الصور القديمة المحفوظة داخل قاعدة البيانات تمر عبر خادم الموقع. انقلها مرة واحدة إلى التخزين المباشر لإيقاف استهلاك Fast Origin لكل صورة جديدة يفتحها الزوار.</p>
    <button className="btn btn-primary" type="button" onClick={start} disabled={busy}>{busy?`جاري النقل${migrated?` (${migrated})`:''}`:'نقل الصور القديمة الآن'}</button>
    {busy&&<div className="upload-progress"><span className="media-migration-progress"/></div>}
    {message&&<p className="small media-migration-message" aria-live="polite">{message}</p>}
    {error&&<p className="inline-warning" role="alert">{error}</p>}
  </div>;
}
