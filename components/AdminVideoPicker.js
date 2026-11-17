'use client';

import { useRef, useState } from 'react';
import { uploadMedia } from '../lib/clientMediaUpload';
import { compressHeroVideo } from '../lib/clientVideoCompression';

const VIDEO_TYPES = new Set(['video/mp4','video/webm','video/quicktime']);
const MAX_UPLOADABLE_VIDEO = 40 * 1024 * 1024;

function detectVideoType(file){
  const declared=String(file?.type||'').toLowerCase();
  if(VIDEO_TYPES.has(declared)) return declared;
  const extension=String(file?.name||'').split('.').pop()?.toLowerCase();
  return extension==='mp4'?'video/mp4':extension==='webm'?'video/webm':extension==='mov'?'video/quicktime':'';
}

function uploadName(file, type){
  const base=String(file?.name||'hero-video')
    .replace(/\.[^.]+$/,'')
    .replace(/[^a-zA-Z0-9_-]+/g,'-')
    .slice(0,80)||'hero-video';
  const extension=type==='video/webm'?'webm':type==='video/quicktime'?'mov':'mp4';
  return `${base}.${extension}`;
}

function directUploadFile(file, inputType){
  return file.type===inputType
    ? file
    : new File([file],file.name||'hero-video',{type:inputType,lastModified:file.lastModified});
}

export default function AdminVideoPicker({name='heroVideo', label='فيديو الواجهة', defaultValue=''}) {
  const [value,setValue]=useState(defaultValue||'');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [progress,setProgress]=useState(0);
  const [stage,setStage]=useState('');
  const [showUrl,setShowUrl]=useState(false);
  const inputRef=useRef(null);

  async function onFile(file){
    if(!file) return;
    const inputType=detectVideoType(file);
    if(!inputType){
      setError('اختر فيديو MP4 أو WebM أو MOV.');
      return;
    }
    if(file.size>120*1024*1024){setError('حجم الفيديو كبير جداً. الحد الأقصى قبل الضغط 120MB.');return}
    setBusy(true);setError('');setProgress(0);
    try{
      setStage('جاري ضغط الفيديو على جهازك...');
      const inputFile=directUploadFile(file,inputType);
      const optimized=await compressHeroVideo(inputFile,setProgress);
      if(optimized.blob.size>16*1024*1024) throw new Error('الفيديو ما زال أكبر من 16MB بعد الضغط. اختر فيديو أقصر.');
      const outputType=optimized.blob.type||inputType;
      const uploadFile=new File([optimized.blob],uploadName(file,outputType),{type:outputType});
      setStage(optimized.compressed?'تم الضغط — جاري الرفع...':'الفيديو مضغوط مسبقاً — جاري الرفع...');
      const blob=await uploadMedia(uploadFile,'video',value=>setProgress(45+Math.round(value*0.55)));
      setValue(blob.url);
      setProgress(100);
    }catch(e){
      let caught=e;
      const msg=String(e?.message||'');
      const canUseDirectUpload=file.size<=MAX_UPLOADABLE_VIDEO&&(
        msg.includes('استغرق ضغط الفيديو')||
        msg.includes('لا يدعم ضغط الفيديو')
      );
      if(canUseDirectUpload){
        try{
          setStage('تعذر الضغط — جاري الرفع المباشر...');
          const uploadFile=directUploadFile(file,inputType);
          const blob=await uploadMedia(uploadFile,'video',value=>setProgress(Math.round(value)));
          setValue(blob.url);
          setProgress(100);
          return;
        }catch(fallbackError){
          caught=fallbackError;
        }
      }
      const caughtMessage=String(caught?.message||'');
      if(caughtMessage.includes('R2')||caughtMessage.includes('غير مهيأ')){
        setError('خدمة Cloudflare R2 غير مهيأة بعد.');
      }else if(caughtMessage.includes('مصرح')||caughtMessage.toLowerCase().includes('unauthorized')){
        setError('انتهت جلسة الإدارة أو لا تملك الصلاحية. سجّل الدخول من جديد ثم حاول مرة أخرى.');
      }else{
        setError(caughtMessage||'تعذر رفع الفيديو. تحقق من الاتصال وحاول مرة أخرى.');
      }
    }finally{setBusy(false);setStage('');if(inputRef.current) inputRef.current.value=''}
  }

  return <div className="field full admin-video-picker">
    <label>{label}</label>
    <input type="hidden" name={name} value={value} required/>
    <div className="admin-image-actions admin-video-actions">
      <button className="btn btn-primary" type="button" onClick={()=>inputRef.current?.click()} disabled={busy}>{busy?`${stage||'جاري التجهيز'} ${progress}%`:'رفع فيديو من الجهاز'}</button>
      <button className="btn btn-soft" type="button" onClick={()=>setShowUrl(v=>!v)}>{showUrl?'إخفاء الرابط':'استخدام رابط فيديو'}</button>
      {value&&<button className="btn btn-danger" type="button" onClick={()=>{setValue('');setProgress(0)}}>إزالة</button>}
    </div>
    <input ref={inputRef} className="admin-file-input" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>onFile(e.target.files?.[0])}/>
    {busy&&<div className="upload-progress" aria-label={`تم رفع ${progress}%`}><span style={{width:`${progress}%`}}/></div>}
    {showUrl&&<input className="admin-image-url" value={value} onChange={e=>setValue(e.target.value)} placeholder="https://.../video.mp4"/>}
    {value&&<div className="admin-video-preview"><video src={value} controls muted playsInline preload="none"/></div>}
    <p className="small">يتم تقليل الدقة والحجم تلقائياً عند الحاجة ثم حفظ الفيديو في Cloudflare R2. الفيديوهات الصغيرة تُرفع مباشرة، وإذا تعذر الضغط على الجهاز سيجرب النظام الرفع المباشر ضمن الحد المسموح.</p>
    {error&&<p className="inline-warning">{error}</p>}
  </div>;
}
