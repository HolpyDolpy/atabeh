'use client';

import { useState } from 'react';
import AdminImagePicker from './AdminImagePicker';
import AdminVideoPicker from './AdminVideoPicker';

function ErrorBox({message}){return message?<div className="form-error" role="alert">{message}</div>:null}
function SuccessBox({message}){return message?<div className="notice success-notice" role="status">{message}</div>:null}

async function saveForm(form){
  const response=await fetch('/api/admin/homepage',{method:'POST',body:new FormData(form),headers:{'x-requested-with':'fetch'}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||'تعذر الحفظ. تحقق من الحقول وحاول مرة أخرى.');
  return data;
}

export default function HomepageSettingsForms({settings,products=[]}){
  const [heroBusy,setHeroBusy]=useState(false),[heroError,setHeroError]=useState(''),[heroSuccess,setHeroSuccess]=useState('');
  const [roomBusy,setRoomBusy]=useState(false),[roomError,setRoomError]=useState(''),[roomSuccess,setRoomSuccess]=useState('');
  const [featuredBusy,setFeaturedBusy]=useState(false),[featuredError,setFeaturedError]=useState(''),[featuredSuccess,setFeaturedSuccess]=useState('');
  const [featuredSearch,setFeaturedSearch]=useState('');
  const [featuredIds,setFeaturedIds]=useState(()=>{
    try{const ids=JSON.parse(settings.featuredProductIds||'[]');return Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'))].slice(0,5):[]}catch{return []}
  });
  const [showcaseBusy,setShowcaseBusy]=useState(false),[showcaseError,setShowcaseError]=useState(''),[showcaseSuccess,setShowcaseSuccess]=useState('');
  const [showcaseTitle,setShowcaseTitle]=useState(settings.showcaseTitle||'من أعمالنا');
  const [showcaseCards,setShowcaseCards]=useState(()=>{
    try{
      const parsed=JSON.parse(settings.showcaseCards||'[]');
      return Array.isArray(parsed)?parsed.slice(0,24).map((card,index)=>({id:`saved-${index}`,...card,size:card?.size==='large'?'large':'small'})):[];
    }catch{return []}
  });
  const [socialBusy,setSocialBusy]=useState(false),[socialError,setSocialError]=useState(''),[socialSuccess,setSocialSuccess]=useState('');

  async function submitHero(event){
    event.preventDefault();if(heroBusy)return;
    const form=event.currentTarget,data=new FormData(form);
    if(!String(data.get('heroVideo')||'').trim()){setHeroError('أضف فيديو للواجهة الرئيسية أولاً.');setHeroSuccess('');return}
    if(!String(data.get('heroPoster')||'').trim()){setHeroError('أضف صورة غلاف للفيديو حتى لا تظهر مساحة فارغة قبل التشغيل.');setHeroSuccess('');return}
    setHeroBusy(true);setHeroError('');setHeroSuccess('');
    try{await saveForm(form);setHeroSuccess('تم حفظ فيديو الواجهة وصورته بنجاح.')}catch(error){setHeroError(error?.message||'تعذر حفظ فيديو الواجهة.')}finally{setHeroBusy(false)}
  }

  async function submitRoomPhoto(event){
    event.preventDefault();if(roomBusy)return;
    setRoomBusy(true);setRoomError('');setRoomSuccess('');
    try{await saveForm(event.currentTarget);setRoomSuccess('تم حفظ صورة قسم الغرفة. ستظهر الصورة الجديدة في الصفحة الرئيسية.')}
    catch(error){setRoomError(error?.message||'تعذر حفظ الصورة.')}
    finally{setRoomBusy(false)}
  }

  function toggleFeaturedProduct(id){
    setFeaturedError('');setFeaturedSuccess('');
    if(featuredIds.includes(id)){
      setFeaturedIds(previous=>previous.filter(item=>item!==id));
      return;
    }
    if(featuredIds.length>=5){
      setFeaturedError('يمكنك اختيار 5 سجادات مميزة كحد أقصى.');
      return;
    }
    setFeaturedIds(previous=>previous.includes(id)?previous:[...previous,id]);
  }

  async function submitFeatured(event){
    event.preventDefault();if(featuredBusy)return;
    setFeaturedBusy(true);setFeaturedError('');setFeaturedSuccess('');
    try{await saveForm(event.currentTarget);setFeaturedSuccess('تم حفظ السجادات المميزة وترتيبها على الصفحة الرئيسية.')}
    catch(error){setFeaturedError(error?.message||'تعذر حفظ السجادات المميزة.')}
    finally{setFeaturedBusy(false)}
  }

  async function submitSocial(event){
    event.preventDefault();if(socialBusy)return;
    const form=event.currentTarget,data=new FormData(form);
    for(const key of ['socialInstagram','socialTikTok','socialFacebook']){
      const value=String(data.get(key)||'').trim();
      if(value&&!value.startsWith('https://')){setSocialError('روابط التواصل يجب أن تبدأ بـ https://');setSocialSuccess('');return}
    }
    setSocialBusy(true);setSocialError('');setSocialSuccess('');
    try{await saveForm(form);setSocialSuccess('تم حفظ روابط التواصل الاجتماعي.')}catch(error){setSocialError(error?.message||'تعذر حفظ روابط التواصل.')}finally{setSocialBusy(false)}
  }

  function updateShowcaseCard(id,key,value){setShowcaseCards(cards=>cards.map(card=>card.id===id?{...card,[key]:value}:card))}
  function addShowcaseCard(){
    setShowcaseCards(cards=>cards.length>=24?cards:[...cards,{id:`new-${Date.now()}-${cards.length}`,title:'',description:'',image:'',link:'',size:'small'}]);
    setShowcaseError('');setShowcaseSuccess('');
  }
  function removeShowcaseCard(id){setShowcaseCards(cards=>cards.filter(card=>card.id!==id));setShowcaseError('');setShowcaseSuccess('')}
  function moveShowcaseCard(index,direction){
    const target=index+direction;if(target<0||target>=showcaseCards.length)return;
    setShowcaseCards(cards=>{const next=[...cards];[next[index],next[target]]=[next[target],next[index]];return next});
  }

  async function submitShowcase(event){
    event.preventDefault();if(showcaseBusy)return;
    const cards=showcaseCards.map(({title,description,image,link,size})=>({title:String(title||'').trim(),description:String(description||'').trim(),image:String(image||'').trim(),link:String(link||'').trim(),size:size==='large'?'large':'small'}));
    const missingIndex=cards.findIndex(card=>!card.title||!card.image);
    if(missingIndex>=0){setShowcaseError(`أضف صورة وعنواناً للعمل رقم ${missingIndex+1}.`);setShowcaseSuccess('');return}
    const badLinkIndex=cards.findIndex(card=>card.link&&!card.link.startsWith('/')&&!card.link.startsWith('https://'));
    if(badLinkIndex>=0){setShowcaseError(`رابط العمل رقم ${badLinkIndex+1} يجب أن يبدأ بـ / أو https://`);setShowcaseSuccess('');return}
    setShowcaseBusy(true);setShowcaseError('');setShowcaseSuccess('');
    try{
      const data=new FormData();data.set('section','showcase');data.set('showcaseTitle',showcaseTitle);data.set('showcaseCards',JSON.stringify(cards));
      const response=await fetch('/api/admin/homepage',{method:'POST',body:data,headers:{'x-requested-with':'fetch'}});
      const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'تعذر الحفظ.');
      setShowcaseSuccess('تم حفظ حزام أعمالنا بنجاح.');
    }catch(error){setShowcaseError(error?.message||'تعذر حفظ حزام أعمالنا.')}finally{setShowcaseBusy(false)}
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

    <div className="admin-card-v6 admin-room-photo-editor-v35">
      <h2>صورة قسم الغرفة في الصفحة الرئيسية</h2>
      <p className="small">هذه هي الصورة الكبيرة بجانب عبارة «قطعة واحدة، وتتغيّر حكاية المكان». يمكنك تغييرها متى شئت من هنا، ولن تتغير صور المنتجات.</p>
      <form onSubmit={submitRoomPhoto} noValidate data-no-global-loading="true">
        <input type="hidden" name="section" value="roomPhoto"/>
        <AdminImagePicker name="roomPhoto" label="صورة الغرفة والسجادة" defaultValue={settings.roomPhoto||''}/>
        <p className="small">لأفضل وضوح، استخدم صورة أصلية يكون ضلعها الأطول 1200px أو أكثر. لن نزيد سطوعها أو نغيّر ألوانها.</p>
        <ErrorBox message={roomError}/><SuccessBox message={roomSuccess}/>
        <button className="btn btn-primary" type="submit" disabled={roomBusy}>{roomBusy?'جاري الحفظ...':'حفظ صورة القسم'}</button>
      </form>
    </div>

    <div className="admin-card-v6 admin-featured-editor-v35">
      <div className="admin-showcase-heading-v28"><div><h2>السجادات المميزة في الصفحة الرئيسية</h2><p className="small">اختر حتى 5 سجادات بعناية لتظهر في قسم «اختيارات عتبة». ترتيب الاختيار هو ترتيب العرض، ويمكنك إزالة أي سجادة وإبدالها لاحقاً.</p></div><span className="admin-featured-count-v35">{featuredIds.length} / 5 مختارة</span></div>
      <form onSubmit={submitFeatured} noValidate data-no-global-loading="true">
        <input type="hidden" name="section" value="featuredProducts"/>
        <input type="hidden" name="featuredProductIds" value={JSON.stringify(featuredIds)}/>
        <div className="field"><label>ابحث باسم السجادة أو النوع</label><input type="search" value={featuredSearch} onChange={event=>setFeaturedSearch(event.target.value)} placeholder="مثلاً: كلاسيكي، أزرق..." /></div>
        {products?.length?<div className="admin-featured-products-v35">{products.filter(product=>!featuredSearch.trim()||`${product.name} ${product.categoryName}`.toLowerCase().includes(featuredSearch.trim().toLowerCase())).map(product=><label className={`admin-featured-product-v35 ${featuredIds.includes(product.id)?'is-selected':''}`} key={product.id}>
          <input type="checkbox" checked={featuredIds.includes(product.id)} onChange={()=>toggleFeaturedProduct(product.id)} aria-label={`اختيار ${product.name} للسجادات المميزة`}/>
          <img src={product.image||'/images/room-rug-preview.webp'} alt="" loading="lazy" decoding="async"/>
          <span className="admin-featured-product-copy-v35"><strong>{product.name}</strong><small>{product.categoryName}</small><bdi dir="rtl">{product.basePrice.toLocaleString('en-US',{maximumFractionDigits:2})} ₪/م²</bdi></span>
          {featuredIds.includes(product.id)&&<span className="admin-featured-selected-v35" aria-hidden="true">✓</span>}
        </label>)}</div>:<div className="admin-empty">لا توجد سجادات منشورة لاختيارها.</div>}
        <ErrorBox message={featuredError}/><SuccessBox message={featuredSuccess}/>
        <button className="btn btn-primary" type="submit" disabled={featuredBusy}>{featuredBusy?'جاري الحفظ...':'حفظ السجادات المميزة'}</button>
      </form>
    </div>

    <div className="admin-card-v6"><div className="admin-showcase-heading-v28"><div><h2>حزام «من أعمالنا»</h2><p className="small">أضف حتى 24 صندوقاً، اختر لكل واحد حجماً كبيراً أو صغيراً، ورتبها كما تريد. الرابط اختياري.</p></div><button className="btn btn-soft" type="button" onClick={addShowcaseCard} disabled={showcaseCards.length>=24}>+ إضافة صندوق</button></div>
      <form onSubmit={submitShowcase} noValidate data-no-global-loading="true">
        <div className="field"><label>عنوان الحزام</label><input value={showcaseTitle} onChange={event=>setShowcaseTitle(event.target.value)} maxLength="120"/></div>
        {showcaseCards.length?<div className="admin-home-grid admin-showcase-grid-v28">{showcaseCards.map((card,index)=><div className="admin-home-panel" key={card.id}>
          <div className="admin-showcase-item-head-v28"><h3>العمل {index+1}</h3><div className="admin-showcase-order-v28"><button className="btn btn-soft" type="button" onClick={()=>moveShowcaseCard(index,-1)} disabled={index===0}>رفع</button><button className="btn btn-soft" type="button" onClick={()=>moveShowcaseCard(index,1)} disabled={index===showcaseCards.length-1}>خفض</button><button className="btn btn-danger" type="button" onClick={()=>removeShowcaseCard(card.id)}>حذف</button></div></div>
          <AdminImagePicker name={`showcase-photo-${card.id}`} label="الصورة" defaultValue={card.image||''} onValueChange={value=>updateShowcaseCard(card.id,'image',value)}/>
          <div className="field"><label>العنوان</label><input value={card.title||''} onChange={event=>updateShowcaseCard(card.id,'title',event.target.value)} maxLength="120"/></div>
          <div className="field"><label>الوصف (اختياري)</label><textarea rows="3" value={card.description||''} onChange={event=>updateShowcaseCard(card.id,'description',event.target.value)} maxLength="400"/></div>
          <div className="field"><label>الرابط (اختياري)</label><input value={card.link||''} onChange={event=>updateShowcaseCard(card.id,'link',event.target.value)} placeholder="/shop أو https://..."/></div>
          <div className="field"><label>حجم الصندوق</label><select value={card.size||'small'} onChange={event=>updateShowcaseCard(card.id,'size',event.target.value)}><option value="small">صغير</option><option value="large">كبير</option></select></div>
        </div>)}</div>:<div className="admin-empty admin-showcase-empty-v28">لا توجد أعمال مضافة. اضغط «إضافة صندوق» لبدء الحزام.</div>}
        <ErrorBox message={showcaseError}/><SuccessBox message={showcaseSuccess}/>
        <button className="btn btn-primary" type="submit" disabled={showcaseBusy}>{showcaseBusy?'جاري الحفظ...':'حفظ حزام أعمالنا'}</button>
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
