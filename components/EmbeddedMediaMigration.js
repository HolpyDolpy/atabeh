'use client';

import { useState } from 'react';

export default function EmbeddedMediaMigration(){
  const [busy,setBusy]=useState(false);
  const [migrated,setMigrated]=useState(0);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  async function start(){
    setBusy(true);setMigrated(0);setMessage('جاري البحث عن الصور القديمة...');setError('');
    let completed=0,failed=0;
    const skipped=new Set();
    try{
      for(let attempt=0;attempt<1000;attempt++){
        const response=await fetch('/api/admin/media/migrate',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({skip:[...skipped]})
        });
        const json=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(`${json.error||'تعذر نقل الصور القديمة.'}${json.code?` (${json.code})`:''}`);
        if(json.done){
          if(completed||failed) setMessage(`تم نقل ${completed} ملف إلى Cloudflare R2${failed?`، وتعذر استرجاع ${failed} ملف قديم.`:'.'}`);
          else setMessage('كل الصور والفيديوهات محفوظة بالفعل في Cloudflare R2.');
          return;
        }
        if(json.skipped&&json.skip){
          skipped.add(json.skip);failed+=1;
          setMessage(`تم نقل ${completed} ملف — تعذر استرجاع ${failed}${json.label?` (${json.label})`:''}${json.reason?`: ${json.reason}`:''}`);
          continue;
        }
        if(json.migrated){completed+=1;setMigrated(completed);setMessage(`تم نقل ${completed} ملف${json.label?` — ${json.label}`:''}`)}
      }
      throw new Error('عدد الصور كبير جداً لإكماله في جلسة واحدة. اضغط الزر مرة أخرى للمتابعة.');
    }catch(e){setError(e?.message||'تعذر نقل الصور القديمة.');}
    finally{setBusy(false)}
  }

  return <div className="admin-card-v6 media-migration-card">
    <h2>نقل الوسائط إلى Cloudflare R2</h2>
    <p>ينقل هذا الإجراء الصور والفيديوهات القديمة من قاعدة البيانات أو Vercel Blob إلى Cloudflare R2، ثم يحدّث الرابط فقط بعد نجاح كل ملف.</p>
    <button className="btn btn-primary" type="button" onClick={start} disabled={busy}>{busy?`جاري النقل${migrated?` (${migrated})`:''}`:'نقل الوسائط القديمة الآن'}</button>
    {busy&&<div className="upload-progress"><span className="media-migration-progress"/></div>}
    {message&&<p className="small media-migration-message" aria-live="polite">{message}</p>}
    {error&&<p className="inline-warning" role="alert">{error}</p>}
  </div>;
}
