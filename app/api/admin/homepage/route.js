import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/auth';
import { sameOriginOrThrow } from '../../../../lib/security';
import { cleanImageValue } from '../../../../lib/imageInput';
import { prisma } from '../../../../lib/db';

function cleanText(v,max=500){ return String(v||'').trim().slice(0,max); }
function cleanLink(v){ const x=cleanText(v,600); if(!x) throw new Error('EMPTY_LINK'); if(!x.startsWith('/')&&!x.startsWith('https://')) throw new Error('BAD_LINK'); return x; }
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
    }else if(section==='promo'){
      const data={};
      for(const i of [1,2]){
        const title=cleanText(f.get(`promoTitle${i}`),120); if(!title) throw new Error(`EMPTY_TITLE_${i}`);
        data[`promoImage${i}`]=cleanImageRequired(f.get(`promoImage${i}`)); data[`promoTitle${i}`]=title;
        data[`promoText${i}`]=cleanText(f.get(`promoText${i}`),400); data[`promoLink${i}`]=cleanLink(f.get(`promoLink${i}`));
      }
      await Promise.all(Object.entries(data).map(([k,v])=>save(k,v)));
    }else if(section==='showcase'){
      const raw=String(f.get('showcaseCards')||'[]');
      if(raw.length>24*2_000_000+50000) throw new Error('BAD_SHOWCASE');
      let cards;try{cards=JSON.parse(raw)}catch{throw new Error('BAD_SHOWCASE')}
      if(!Array.isArray(cards)||cards.length>24) throw new Error('BAD_SHOWCASE');
      const validated=cards.map(card=>{
        if(!card||typeof card!=='object')throw new Error('BAD_SHOWCASE');
        const title=cleanText(card.title,100),image=cleanImageRequired(card.image),link=cleanLink(card.link);
        if(!title)throw new Error('EMPTY_SHOWCASE_TITLE');
        return {title,image,link,description:cleanText(card.description,250),size:card.size==='large'?'large':'small'};
      });
      await save('showcaseCards',JSON.stringify(validated));
    }else if(section==='social'){
      const data={socialInstagram:cleanSocial(f.get('socialInstagram')),socialTikTok:cleanSocial(f.get('socialTikTok')),socialFacebook:cleanSocial(f.get('socialFacebook'))};
      await Promise.all(Object.entries(data).map(([k,v])=>save(k,v)));
    }else return NextResponse.json({error:'اختر قسماً صحيحاً للحفظ.'},{status:400});
    return NextResponse.json({ok:true});
  }catch(err){
    const m=String(err?.message||'');
    if(m==='BAD_SHOWCASE') return NextResponse.json({error:'تعذر حفظ البطاقات. تحقق من البيانات (24 بطاقة كحد أقصى).'}, {status:400});
    if(m==='EMPTY_SHOWCASE_TITLE') return NextResponse.json({error:'عنوان البطاقة مطلوب.'},{status:400});
    if(m==='EMPTY_VIDEO') return NextResponse.json({error:'أضف فيديو للواجهة الرئيسية أولاً.'},{status:400});
    if(m==='EMPTY_IMAGE') return NextResponse.json({error:'الصورة مطلوبة. اختر صورة قبل الحفظ.'},{status:400});
    if(m.startsWith('EMPTY_TITLE_')) return NextResponse.json({error:'عنوان القسم مطلوب. لا يمكن حفظ قسم فارغ.'},{status:400});
    if(m==='EMPTY_LINK') return NextResponse.json({error:'رابط القسم مطلوب.'},{status:400});
    if(m==='BAD_LINK') return NextResponse.json({error:'الرابط غير صالح. استخدم رابطاً يبدأ بـ / أو https://.'},{status:400});
    if(m==='BAD_VIDEO') return NextResponse.json({error:'رابط الفيديو غير صالح.'},{status:400});
    if(m==='BAD_SOCIAL') return NextResponse.json({error:'رابط التواصل غير صالح. استخدم رابطاً كاملاً يبدأ بـ https://.'},{status:400});
    return NextResponse.json({error:'تعذر حفظ الإعدادات. تحقق من الحقول وحاول مرة أخرى.'},{status:400});
  }
}
