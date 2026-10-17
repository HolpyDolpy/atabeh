'use client';

import { useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('تعذر ضغط الصورة.')),
    type,
    quality
  ));
}

async function compressImage(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('يرجى اختيار صورة فقط.');
  if (file.size > 12 * 1024 * 1024) throw new Error('الصورة كبيرة جداً. الحد الأقصى قبل الضغط 12MB.');

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasBlob(canvas, 'image/webp', 0.78);
    if (blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg', 0.80);
    if (blob.size > 1_500_000) blob = await canvasBlob(canvas, blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg', 0.62);
    if (blob.size > 2_000_000) throw new Error('الصورة ما زالت كبيرة بعد الضغط. جرّب صورة أصغر.');
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function AdminImagePicker({ name='image', label='الصورة', defaultValue='', required=false, onValueChange }) {
  const [value, setValue] = useState(defaultValue || '');
  function changeValue(next){setValue(next);onValueChange?.(next);}
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [showUrl, setShowUrl] = useState(false);
  const uploadRef = useRef(null);
  const cameraRef = useRef(null);

  async function onFile(file) {
    if (!file) return;
    setBusy(true); setError(''); setProgress(0);
    try {
      const compressed = await compressImage(file);
      const extension = compressed.type === 'image/webp' ? 'webp' : 'jpg';
      const base = String(file.name || 'product-image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80) || 'product-image';
      const uploadFile = new File([compressed], `${base}.${extension}`, { type: compressed.type });
      const result = await upload(`images/${base}.${extension}`, uploadFile, {
        access: 'public',
        handleUploadUrl: '/api/admin/upload/image',
        multipart: false,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage || 0))
      });
      changeValue(result.url);
      setProgress(100);
    }
    catch (e) {
      const message = String(e?.message || '');
      if (message.includes('BLOB') || message.toLowerCase().includes('token')) setError('خدمة رفع الصور غير مهيأة. اربط Vercel Blob بالمشروع ثم حاول مرة أخرى.');
      else if (message.includes('مصرح') || message.toLowerCase().includes('unauthorized')) setError('انتهت جلسة الإدارة. سجّل الدخول من جديد ثم حاول مرة أخرى.');
      else setError(message || 'تعذر معالجة الصورة أو رفعها.');
    }
    finally { setBusy(false); }
  }

  const preview = value && (value.startsWith('/') || value.startsWith('https://') || value.startsWith('data:image/'));
  return <div className="field full admin-image-picker">
    <label>{label}</label>
    <input type="hidden" name={name} value={value} required={required}/>
    <div className="admin-image-actions">
      <button className="btn btn-soft" type="button" onClick={()=>uploadRef.current?.click()} disabled={busy}>{busy?'جاري تجهيز الصورة...':'رفع صورة'}</button>
      <button className="btn btn-soft" type="button" onClick={()=>cameraRef.current?.click()} disabled={busy}>التقاط صورة الآن</button>
      <button className="btn btn-soft" type="button" onClick={()=>setShowUrl(v=>!v)}>{showUrl?'إخفاء الرابط':'استخدام رابط'}</button>
      {value && <button className="btn btn-danger" type="button" onClick={()=>changeValue('')}>إزالة</button>}
    </div>
    <input ref={uploadRef} className="admin-file-input" type="file" accept="image/*" onChange={e=>onFile(e.target.files?.[0])}/>
    <input ref={cameraRef} className="admin-file-input" type="file" accept="image/*" capture="environment" onChange={e=>onFile(e.target.files?.[0])}/>
    {busy&&<div className="upload-progress" aria-label={`تم رفع ${progress}%`}><span style={{width:`${progress}%`}}/></div>}
    {showUrl && <input className="admin-image-url" value={value.startsWith('data:image/')?'':value} onChange={e=>changeValue(e.target.value)} placeholder="الصق رابط HTTPS / مسار صورة"/>}
    {preview && <div className="admin-image-preview"><img src={value} alt="معاينة الصورة"/></div>}
    <p className="small">يتم ضغط الصورة ثم رفعها مباشرة إلى التخزين السريع، بدون تمرير ملف الصورة عبر خادم الموقع.</p>
    {error && <p className="inline-warning">{error}</p>}
  </div>;
}
