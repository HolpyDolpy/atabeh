'use client';

import { useState } from 'react';
import AdminImagePicker from './AdminImagePicker';
import AdminVideoPicker from './AdminVideoPicker';

function ErrorBox({message}){return message?<div className="form-error" role="alert">{message}</div>:null}
function SuccessBox({message}){return message?<div className="notice success-notice" role="status">{message}</div>:null}

async function saveForm(form){
  const r=await fetch('/api/admin/homepage',{method:'POST',body:new FormData(form),headers:{'x-requested-with':'fetch'}});
  const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error||'تعذر الحفظ. تحقق من الحقول وحاول مرة أخرى.');
  return data;
}

export default function HomepageSettingsForms({settings}){
  const [heroBusy,setHeroBusy]=useState(false), [heroError,setHeroError]=useState(''), [heroSuccess,setHeroSuccess]=useState('');
  const [promoBusy,setPromoBusy]=useState(false), [promoError,setPromoError]=useState(''), [promoSuccess,setPromoSuccess]=useState('');
  const [showcaseCards,setShowcaseCards]=useState(()=>{try{const parsed=JSON.parse(settings.showcaseCards||'[]');return Array.isArray(parsed)?parsed:[]}catch{return []}}),[showcaseBusy,setShowcaseBusy]=useState(false),[showcaseError,setShowcaseError]=useState(''),[showcaseSuccess,setShowcaseSuccess]=useState('');
  const [socialBusy,setSocialBusy]=useState(false), [socialError,setSocialError]=useState(''), [socialSuccess,setSocialSuccess]=useState('');

  async function submitHero(e){
    e.preventDefault(); if(heroBusy) return;
    const f=e.currentTarget, fd=new FormData(f);
    const video=String(fd.get('heroVideo')||'').trim();
    const poster=String(fd.get('heroPoster')||'').trim();
    if(!video){setHeroError('أضف فيديو للواجهة الرئيسية أولاً.');setHeroSuccess('');return}
    if(!poster){setHeroError('أضف صورة غلاف للفيديو حتى لا تظهر مساحة فارغة قبل التشغيل.');setHeroSuccess('');return}
    setHeroBusy(true);setHeroError('');setHeroSuccess('');
    try{await saveForm(f);setHeroSuccess('تم حفظ فيديو الواجهة وصورته بنجاح.')}catch(err){setHeroError(err?.message||'تعذر حفظ فيديو الواجهة.')}finally{setHeroBusy(false)}
  }


  async function submitSocial(e){
    e.preventDefault(); if(socialBusy) return;
    const f=e.currentTarget, fd=new FormData(f);
    for(const key of ['socialInstagram','socialTikTok','socialFacebook']){
      const value=String(fd.get(key)||'').trim();
      if(value && !value.startsWith('https://')){setSocialError('روابط التواصل يجب أن تبدأ بـ https://');setSocialSuccess('');return}
    }
    setSocialBusy(true);setSocialError('');setSocialSuccess('');
    try{await saveForm(f);setSocialSuccess('تم حفظ روابط التواصل الاجتماعي.')}catch(err){setSocialError(err?.message||'تعذر حفظ روابط التواصل.')}finally{setSocialBusy(false)}
  }

  function updateShowcase(index,key,value){setShowcaseCards(old=>old.map((card,i)=>i===index?{...card,[key]:value}:card));}
  async function submitShowcase(e){
    e.preventDefault();if(showcaseBusy)return;
    const items=showcaseCards.map(card=>({title:String(card.title||'').trim(),description:String(card.description||'').trim(),image:String(card.image||'').trim(),link:String(card.link||'').trim(),size:card.size==='large'?'large':'small'}));
    if(items.some(card=>!card.title||!card.image||!card.link)){setShowcaseError('لكل بطاقة عنوان وصورة ورابط. يمكنك حذف البطاقة غير المكتملة.');setShowcaseSuccess('');return}
    setShowcaseBusy(true);setShowcaseError('');setShowcaseSuccess('');
    try{
      const fd=new FormData();fd.set('section','showcase');fd.set('showcaseCards',JSON.stringify(items));
      const res=await fetch('/api/admin/homepage',{method:'POST',body:fd,headers:{'x-requested-with':'fetch'}});
      const json=await res.json().catch(()=>({}));if(!res.ok)throw new Error(json.error||'تعذر الحفظ');
      setShowcaseSuccess('تم حفظ شريط البطاقات بنجاح.');
    }catch(err){setShowcaseError(err?.message||'تعذر حفظ الشريط.')}finally{setShowcaseBusy(false)}
  }
  
  async function submitPromo(e){
    e.preventDefault(); if(promoBusy) return;
    const f=e.currentTarget, fd=new FormData(f);
    for(const i of [1,2]){
      const image=String(fd.get(`promoImage${i}`)||'').trim();
      const title=String(fd.get(`promoTitle${i}`)||'').trim();
      const link=String(fd.get(`promoLink${i}`)||'').trim();
      if(!image){setPromoError(`أضف صورة للقسم ${i===1?'الأول':'الثاني'}.`);setPromoSuccess('');return}
      if(!title){setPromoError(`اكتب عنوان القسم ${i===1?'الأول':'الثاني'}.`);setPromoSuccess('');return}
      if(!link){setPromoError(`أضف رابطاً للقسم ${i===1?'الأول':'الثاني'}.`);setPromoSuccess('');return}
    }
    setPromoBusy(true);setPromoError('');setPromoSuccess('');
    try{await saveForm(f);setPromoSuccess('تم حفظ أقسام الصفحة الرئيسية بنجاح.')}catch(err){setPromoError(err?.message||'تعذر حفظ أقسام الصفحة الرئيسية.')}finally{setPromoBusy(false)}
  }

  return <>
    <div className="admin-card-v6"><h2>فيديو الواجهة الرئيسية</h2>
      <form onSubmit={submitHero} noValidate data-no-global-loading="true"><input type="hidden" name="section" value="hero"/>
        <AdminVideoPicker name="heroVideo" label="فيديو الواجهة الرئيسية" defaultValue={settings.heroVideo}/>
        <AdminImagePicker name="heroPoster" label="صورة الغلاف قبل تشغيل الفيديو" defaultValue={settings.heroPoster}/>
        <ErrorBox message={heroError}/><SuccessBox message={heroSuccess}/>
        <button className="btn btn-primary" type="submit" disabled={heroBusy}>{heroBusy?'جاري الحفظ...':'حفظ الفيديو'}</button>
      </form>
    </div>
    <div className="admin-card-v6"><h2>شريط المجموعات وأعمالنا</h2><p className="small">أضف عدد البطاقات الذي تريده حتى 24 بطاقة. اختر حجم كل صورة واسحب الشريط في الصفحة الرئيسية. الصور من أعمالكم الحقيقية، بدون أي تعديل تلقائي.</p>
      <form onSubmit={submitShowcase} noValidate data-no-global-loading="true">
        <div className="admin-home-grid">{showcaseCards.map((card,i)=><div className="admin-home-panel" key={i}>
          <div className="showcase-admin-toolbar"><strong>بطاقة {i+1}</strong><button type="button" onClick={()=>setShowcaseCards(old=>old.filter((_,j)=>j!==i))}>حذف</button></div>
          <div className="field"><label>رابط الصورة المستخدم</label><input value={card.image||''} onChange={e=>updateShowcase(i,'image',e.target.value)} placeholder="/images/your-photo.jpg" required/></div>
          <div className="field"><label>العنوان</label><input value={card.title||''} onChange={e=>updateShowcase(i,'title',e.target.value)} required/></div>
          <div className="field"><label>الوصف</label><textarea rows="2" value={card.description||''} onChange={e=>updateShowcase(i,'description',e.target.value)}/></div>
          <div className="field"><label>الرابط</label><input value={card.link||''} onChange={e=>updateShowcase(i,'link',e.target.value)} placeholder="/shop" required/></div>
          <div className="field"><label>حجم البطاقة</label><select value={card.size||'small'} onChange={e=>updateShowcase(i,'size',e.target.value)}><option value="small">صغيرة</option><option value="large">كبيرة</option></select></div>
        </div>)}</div>
        <div className="showcase-admin-actions"><button type="button" className="btn btn-outline" disabled={showcaseCards.length>=24} onClick={()=>setShowcaseCards(old=>[...old,{title:'',description:'',image:'',link:'/shop',size:'small'}])}>+ إضافة بطاقة</button>
        <button className="btn btn-primary" type="submit" disabled={showcaseBusy}>{showcaseBusy?'جاري الحفظ...':'حفظ شريط الأعمال'}</button></div>
        <ErrorBox message={showcaseError}/><SuccessBox message={showcaseSuccess}/>
      </form>
    </div>

    <div className="admin-card-v6"><h2>روابط التواصل الاجتماعي</h2><p className="small">أضف فقط الحسابات التي تريد إظهارها. إذا تركت خانة فارغة فلن يظهر زرها للزوار.</p>
      <form onSubmit={submitSocial} noValidate data-no-global-loading="true"><input type="hidden" name="section" value="social"/>
        <div className="admin-form-grid social-admin-grid">
          <div className="field"><label>Instagram</label><input type="url" name="socialInstagram" defaultValue={settings.socialInstagram||''} placeholder="https://instagram.com/your-account" inputMode="url"/></div>
          <div className="field"><label>TikTok</label><input type="url" name="socialTikTok" defaultValue={settings.socialTikTok||''} placeholder="https://tiktok.com/@your-account" inputMode="url"/></div>
          <div className="field"><label>Facebook</label><input type="url" name="socialFacebook" defaultValue={settings.socialFacebook||''} placeholder="https://facebook.com/your-page" inputMode="url"/></div>
        </div>
        <ErrorBox message={socialError}/><SuccessBox message={socialSuccess}/>
        <button className="btn btn-primary" type="submit" disabled={socialBusy}>{socialBusy?'جاري الحفظ...':'حفظ روابط التواصل'}</button>
      </form>
    </div>
  </>;
}
