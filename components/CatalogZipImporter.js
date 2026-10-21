'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { openAtabehZip } from '../lib/atabehZip';
import { uploadMedia } from '../lib/clientMediaUpload';

function candidatePrice(id,min,max){
  let hash=2166136261;
  for(const char of id)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
  const lo=Math.ceil(min/5),hi=Math.floor(max/5);
  return (lo+(hash%(hi-lo+1)))*5;
}

export default function CatalogZipImporter(){
  const [archive,setArchive]=useState(null);
  const [catalog,setCatalog]=useState(null);
  const [minimum,setMinimum]=useState(50);
  const [maximum,setMaximum]=useState(250);
  const [confirmed,setConfirmed]=useState(false);
  const [running,setRunning]=useState(false);
  const [processed,setProcessed]=useState(0);
  const [skipped,setSkipped]=useState(0);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const stop=useRef(false);
  const finished=useRef(new Set());
  const priceRangeValid=Number.isInteger(minimum)&&Number.isInteger(maximum)&&
    minimum>=5&&maximum<=3000&&maximum>=minimum&&Math.floor(maximum/5)>=Math.ceil(minimum/5);
  const rows=useMemo(()=>catalog&&priceRangeValid?catalog.items.map(item=>({
    ...item,price:candidatePrice(item.id,minimum,maximum)
  })):[],[catalog,priceRangeValid,minimum,maximum]);

  async function chooseFile(file){
    setError('');setCatalog(null);setArchive(null);
    setProcessed(0);setSkipped(0);setMessage('');finished.current.clear();
    if(!file)return;
    try{
      const parsed=await openAtabehZip(file);
      setArchive(file);setCatalog(parsed);
      setMessage(`تم التعرف على ${parsed.items.length} منتج بصوره الرئيسية والمقرّبة.`);
    }catch(e){setError(e.message||'تعذر قراءة الأرشيف.');}
  }

  async function start(){
    if(!catalog||!priceRangeValid||!confirmed||running)return;
    setRunning(true);setError('');stop.current=false;
    let completed=finished.current.size;
    let ignored=0;
    try{
      for(const item of rows){
        if(stop.current)break;
        if(finished.current.has(item.id)){ignored++;continue;}
        setMessage(`رفع صورة ${completed+1} من ${rows.length}: ${item.displayNameSuggestion}`);
        const blob=await catalog.extract(item.asset);
        if(blob.size>2*1024*1024)throw Error('الصورة تجاوزت 2MB: '+item.asset);
        const filename=item.asset.split('/').pop();
        const file=new File([blob],filename,{type:'image/webp'});
        let uploaded;
        for(let attempt=0;attempt<3;attempt++){
          try{uploaded=await uploadMedia(file,'image');break;}
          catch(e){
            if(attempt===2)throw e;
            await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
          }
        }
        if(!/^\/api\/media\/r2\/images\//.test(uploaded.url))
          throw Error('رابط R2 غير صالح: '+item.asset);
        let closeupUrl=null;
        if(item.closeupAsset){
          const detailBlob=await catalog.extract(item.closeupAsset);
          if(detailBlob.size>2*1024*1024)throw Error('صورة التفاصيل تجاوزت 2MB: '+item.closeupAsset);
          const detailFile=new File([detailBlob],item.closeupAsset.split('/').pop(),{type:'image/webp'});
          for(let attempt=0;attempt<3;attempt++){
            try{
              const detailUpload=await uploadMedia(detailFile,'image');
              closeupUrl=detailUpload.url;
              break;
            }catch(e){
              if(attempt===2)throw e;
              await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
            }
          }
          if(!/^\/api\/media\/r2\/images\//.test(closeupUrl))
            throw Error('رابط صورة التفاصيل غير صالح: '+item.closeupAsset);
        }
        const body={
          sourceId:item.id,
          displayName:item.displayNameSuggestion,
          family:item.family,
          image:uploaded.url,
          detailImage:closeupUrl||'',
          color:item.colorName||'',
          colorHex:item.colorHex||'',
          pattern:item.patternName||'',
          sizeOptions:Array.isArray(item.sizeOptions)?item.sizeOptions:[],
          sourceType:item.sourceType||'',
          description:item.descriptionSuggestion||'',
          price:item.price
        };
        let answer;
        for(let attempt=0;attempt<3;attempt++){
          const response=await fetch('/api/admin/catalog/import-draft',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify(body)
          });
          answer=await response.json().catch(()=>({}));
          if(response.ok&&answer.ok)break;
          if(response.status===401||response.status===403)
            throw Error('انتهت جلسة الإدارة. سجّل الدخول ثم أكمل.');
          if(attempt===2)throw Error(answer.error||'تعذر حفظ المسودة.');
          await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
        }
        finished.current.add(item.id);
        completed++;
        setProcessed(completed);
        setMessage(`تم حفظ ${completed} من ${rows.length} مع التفاصيل والألوان والمقاسات كمسودات مخفية. ${answer.created?'':'(موجود مسبقاً)'}`);
      }
      if(!stop.current&&completed===rows.length)
        setMessage(`اكتمل استيراد ${completed} مسودة. جميعها مخفية عن الزبائن حتى اعتماد أسعارها وخاماتها.`);
      else if(stop.current)setMessage(`تم إيقاف الاستيراد بعد ${completed} مسودة. يمكنك المتابعة لاحقاً.`);
      setSkipped(ignored);
    }catch(e){setError(`توقف الاستيراد بعد ${completed} مسودة: ${e?.message||e}`);}
    finally{setRunning(false);}
  }

  return <div dir="rtl" className="admin-card-v6" style={{maxWidth:1100}}>
    <h2>استيراد صور كتالوج عتبة — مسودات</h2>
    <p>اختر أرشيف الصور المحسنة الذي تم تجهيزه. ستُرفع الصور الرئيسية والتفصيلية إلى Cloudflare R2 وتُنشأ المنتجات <strong>مخفية</strong> بألوان ونقشات ومقاسات مقترحة (مخزونها صفر ولا يمكن بيعها).</p>
    <div className="notice" style={{marginBottom:14}}>
      الأسعار عشوائية لأغراض التجهيز فقط، وليست أسعار بيع معتمدة. لا يتم تغيير أي منتج موجود أو حذف أي صورة.
    </div>
    <div className="field">
      <label htmlFor="atb-catalog-zip">ملف atabeh_whatsapp_rich_catalog_20_IMPORT.zip (الصور + الألوان + التفاصيل + المقاسات)</label>
      <input id="atb-catalog-zip" type="file" accept=".zip,application/zip"
        disabled={running} onChange={e=>chooseFile(e.target.files?.[0])}/>
    </div>
    <div className="admin-form-grid">
      <div className="field"><label>أقل سعر تجريبي (₪/م²)</label>
        <input type="number" min="5" max="3000" step="5" disabled={running}
          value={minimum} onChange={e=>setMinimum(Number(e.target.value))}/></div>
      <div className="field"><label>أعلى سعر تجريبي (₪/م²)</label>
        <input type="number" min="5" max="3000" step="5" disabled={running}
          value={maximum} onChange={e=>setMaximum(Number(e.target.value))}/></div>
    </div>
    {!priceRangeValid&&<p role="alert" className="inline-warning">حدد سعراً صحيحاً بين 5 و3000، ومضاعفات 5.</p>}
    {rows.length>0&&<>
      <p className="small">تم العثور على <strong>{rows.length}</strong> مرشحاً. معاينة أول 12 منتجاً:</p>
      <div className="table-wrap" style={{maxHeight:360,overflowY:'auto'}}>
        <table className="table"><thead><tr><th>المنتج</th><th>التصنيف المقترح</th><th>سعر تجريبي</th></tr></thead>
          <tbody>{rows.slice(0,12).map(item=><tr key={item.id}>
            <td>{item.displayNameSuggestion}</td><td>{item.family}</td>
            <td>{item.price} ₪/م²</td></tr>)}</tbody>
        </table>
      </div>
      <label style={{display:'block',margin:'14px 0'}}>
        <input type="checkbox" checked={confirmed} disabled={running}
          onChange={e=>setConfirmed(e.target.checked)}/>
        {' '}أؤكد إنشاء منتجات مخفية بأسعار مؤقتة للمراجعة فقط.
      </label>
    </>}
    <div className="admin-table-actions">
      <button className="btn btn-primary" type="button"
        disabled={!rows.length||!priceRangeValid||!confirmed||running||processed===rows.length}
        onClick={start}>{running?'جاري استيراد الصور والمسودات...':'ابدأ استيراد الصور والمنتجات المخفية'}</button>
      {running&&<button className="btn btn-soft" type="button" onClick={()=>{stop.current=true;}}>إيقاف بعد الصورة الحالية</button>}
      <Link className="btn btn-soft" href="/admin/products">العودة إلى المنتجات</Link>
    </div>
    {rows.length>0&&<progress value={processed} max={rows.length}
      style={{width:'100%',height:16,marginTop:16}}/>}
    {message&&<p role="status" aria-live="polite">{message}</p>}
    {error&&<div className="inline-warning" role="alert">{error}</div>}
    <p className="small">تتم معالجة ZIP داخل متصفحك ورفع الصور واحدة تلو الأخرى، دون ضغطها أو فتحها داخل Cloudflare Worker. إذا توقف الاستيراد، اختر الأرشيف مرة أخرى وأكمل؛ لن تتكرر المنتجات الموجودة.</p>
  </div>;
}
