import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/auth';
import { sameOriginOrThrow } from '../../../../lib/security';
import { cleanImageValue } from '../../../../lib/imageInput';
import { prisma } from '../../../../lib/db';
import { invalidateSiteSettings } from '../../../../lib/cacheInvalidation';

function cleanText(v,max=500){ return String(v||'').trim().slice(0,max); }
function cleanOptionalLink(v){ const x=cleanText(v,600); if(!x) return ''; if(!x.startsWith('/')&&!x.startsWith('https://')) throw new Error('BAD_LINK'); return x; }
function cleanVideo(v){ const x=cleanText(v,1500); if(!x) throw new Error('EMPTY_VIDEO'); if(!x.startsWith('/')&&!x.startsWith('https://')) throw new Error('BAD_VIDEO'); return x; }
function cleanImageRequired(v){ const x=cleanImageValue(v); if(!x) throw new Error('EMPTY_IMAGE'); return x; }
function cleanSocial(v){ const x=cleanText(v,700); if(!x) return ''; if(!x.startsWith('https://')) throw new Error('BAD_SOCIAL'); return x; }
async function save(key,value){ await prisma.siteSetting.upsert({where:{key},update:{value},create:{key,value}}); }

export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'الطلب غير مسموح.'},{status:403})}
  if(!await requireAdmin()) return NextResponse.json({error:'انتهت جلسة الإدارة. سجّل الدخول من جديد.'},{status:401});
  try{
    const f=await request.formData(); const section=String(f.get('section')||'');
    if(section==='hero'){
      const heroVideo=cleanVideo(f.get('heroVideo')); const heroPoster=cleanImageRequired(f.get('heroPoster'));
      await Promise.all([save('heroVideo',heroVideo),save('heroPoster',heroPoster)]);
    }else if(section==='roomPhoto'){
      const roomPhoto=cleanImageValue(f.get('roomPhoto'),{optional:true})||'';
      await save('roomPhoto',roomPhoto);
    }else if(section==='featuredProducts'){
      const raw=String(f.get('featuredProductIds')||'[]');
      if(raw.length>12000) throw new Error('BAD_FEATURED_PRODUCTS');
      let ids;try{ids=JSON.parse(raw)}catch{throw new Error('BAD_FEATURED_PRODUCTS')}
      if(!Array.isArray(ids)||ids.length>5||ids.some(id=>typeof id!=='string'||!id||id.length>100)) throw new Error('BAD_FEATURED_PRODUCTS');
      ids=[...new Set(ids)];
      if(ids.length>5) throw new Error('BAD_FEATURED_PRODUCTS');
      if(ids.length){
        const active=await prisma.product.findMany({where:{id:{in:ids},active:true},select:{id:true}});
        if(active.length!==ids.length) throw new Error('BAD_FEATURED_PRODUCTS');
      }
      await save('featuredProductIds',JSON.stringify(ids));
    }else if(section==='showcase'){
      const raw=String(f.get('showcaseCards')||'[]');
      if(raw.length>24*2_000_000+50000) throw new Error('BAD_SHOWCASE');
      let cards;try{cards=JSON.parse(raw)}catch{throw new Error('BAD_SHOWCASE')}
      if(!Array.isArray(cards)||cards.length>24) throw new Error('BAD_SHOWCASE');
      const validated=cards.map(card=>{
        if(!card||typeof card!=='object') throw new Error('BAD_SHOWCASE');
        const title=cleanText(card.title,120),image=cleanImageRequired(card.image);
        if(!title) throw new Error('EMPTY_SHOWCASE_TITLE');
        return {title,image,link:cleanOptionalLink(card.link),description:cleanText(card.description,400),size:card.size==='large'?'large':'small'};
      });
      const showcaseTitle=cleanText(f.get('showcaseTitle'),120)||'من أعمالنا';
      await Promise.all([save('showcaseTitle',showcaseTitle),save('showcaseCards',JSON.stringify(validated))]);
    }else if(section==='social'){
      const data={socialInstagram:cleanSocial(f.get('socialInstagram')),socialTikTok:cleanSocial(f.get('socialTikTok')),socialFacebook:cleanSocial(f.get('socialFacebook'))};
      await Promise.all(Object.entries(data).map(([k,v])=>save(k,v)));
    }else return NextResponse.json({error:'اختر قسماً صحيحاً للحفظ.'},{status:400});
    invalidateSiteSettings();
    return NextResponse.json({ok:true});
  }catch(err){
    const m=String(err?.message||'');
    if(m==='BAD_FEATURED_PRODUCTS') return NextResponse.json({error:'اختر حتى 5 سجادات منشورة فقط، ثم حاول الحفظ مرة أخرى.'},{status:400});
    if(m==='BAD_SHOWCASE') return NextResponse.json({error:'تعذر حفظ البطاقات. تحقق من البيانات (24 بطاقة كحد أقصى).'},{status:400});
    if(m==='EMPTY_SHOWCASE_TITLE') return NextResponse.json({error:'اكتب عنواناً لكل صورة في قسم أعمالنا.'},{status:400});
    if(m==='EMPTY_VIDEO') return NextResponse.json({error:'أضف فيديو للواجهة الرئيسية أولاً.'},{status:400});
    if(m==='EMPTY_IMAGE') return NextResponse.json({error:'الصورة مطلوبة. اختر صورة قبل الحفظ.'},{status:400});
    if(m==='BAD_LINK') return NextResponse.json({error:'الرابط غير صالح. استخدم رابطاً يبدأ بـ / أو https://.'},{status:400});
    if(m==='BAD_VIDEO') return NextResponse.json({error:'رابط الفيديو غير صالح.'},{status:400});
    if(m==='BAD_SOCIAL') return NextResponse.json({error:'رابط التواصل غير صالح. استخدم رابطاً كاملاً يبدأ بـ https://.'},{status:400});
    return NextResponse.json({error:'تعذر حفظ الإعدادات. تحقق من الحقول وحاول مرة أخرى.'},{status:400});
  }
}
