import { createHash } from 'crypto';
import { put } from '@vercel/blob';
import { prisma } from '../../../../../lib/db';
import { requireAdmin } from '../../../../../lib/auth';
import { isEmbeddedImage } from '../../../../../lib/publicMedia';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;

const DETAIL_PREFIX='__ATB_DETAIL__';

function parseEmbedded(source){
  const match=String(source||'').match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/is);
  if(!match) return null;
  const format=match[1].toLowerCase()==='jpg'?'jpeg':match[1].toLowerCase();
  return {body:Buffer.from(match[2],'base64'),contentType:`image/${format}`,extension:format==='jpeg'?'jpg':format};
}

async function nextCandidate(){
  const product=await prisma.product.findFirst({where:{image:{startsWith:'data:image/'}},select:{id:true,image:true}});
  if(product) return {kind:'product',id:product.id,source:product.image,label:'صورة منتج'};

  const category=await prisma.category.findFirst({where:{image:{startsWith:'data:image/'}},select:{id:true,image:true}});
  if(category) return {kind:'category',id:category.id,source:category.image,label:'صورة قسم'};

  const variant=await prisma.variant.findFirst({where:{image:{startsWith:'data:image/'}},select:{id:true,image:true}});
  if(variant) return {kind:'variant',id:variant.id,source:variant.image,label:'صورة سجادة فرعية'};

  const hero=await prisma.siteSetting.findUnique({where:{key:'heroPoster'},select:{value:true}});
  if(isEmbeddedImage(hero?.value)) return {kind:'heroPoster',source:hero.value,label:'غلاف الواجهة'};

  const showcase=await prisma.siteSetting.findUnique({where:{key:'showcaseCards'},select:{value:true}});
  try{
    const cards=JSON.parse(showcase?.value||'[]');
    const index=Array.isArray(cards)?cards.findIndex(card=>isEmbeddedImage(card?.image)):-1;
    if(index>=0) return {kind:'showcase',index,source:cards[index].image,original:showcase.value,cards,label:'صورة من أعمالنا'};
  }catch{}

  const products=await prisma.product.findMany({where:{gallery:{isEmpty:false}},select:{id:true,gallery:true}});
  for(const row of products){
    for(let index=0;index<row.gallery.length;index++){
      const item=row.gallery[index];
      if(isEmbeddedImage(item)) return {kind:'gallery',id:row.id,index,source:item,gallery:row.gallery,label:'صورة معرض'};
      if(typeof item==='string'&&item.startsWith(DETAIL_PREFIX)){
        try{
          const payload=JSON.parse(item.slice(DETAIL_PREFIX.length));
          if(isEmbeddedImage(payload?.image)) return {kind:'detail',id:row.id,index,source:payload.image,gallery:row.gallery,payload,label:'صورة تفاصيل'};
        }catch{}
      }
    }
  }
  return null;
}

async function saveUrl(candidate,url){
  if(candidate.kind==='product') return (await prisma.product.updateMany({where:{id:candidate.id,image:candidate.source},data:{image:url}})).count;
  if(candidate.kind==='category') return (await prisma.category.updateMany({where:{id:candidate.id,image:candidate.source},data:{image:url}})).count;
  if(candidate.kind==='variant') return (await prisma.variant.updateMany({where:{id:candidate.id,image:candidate.source},data:{image:url}})).count;
  if(candidate.kind==='heroPoster') return (await prisma.siteSetting.updateMany({where:{key:'heroPoster',value:candidate.source},data:{value:url}})).count;
  if(candidate.kind==='showcase'){
    const cards=candidate.cards.map((card,index)=>index===candidate.index?{...card,image:url}:card);
    return (await prisma.siteSetting.updateMany({where:{key:'showcaseCards',value:candidate.original},data:{value:JSON.stringify(cards)}})).count;
  }
  if(candidate.kind==='gallery'||candidate.kind==='detail'){
    const gallery=[...candidate.gallery];
    gallery[candidate.index]=candidate.kind==='gallery'?url:`${DETAIL_PREFIX}${JSON.stringify({...candidate.payload,image:url})}`;
    return (await prisma.product.updateMany({where:{id:candidate.id,gallery:{equals:candidate.gallery}},data:{gallery}})).count;
  }
  return 0;
}

export async function POST(){
  if(!await requireAdmin()) return Response.json({error:'غير مصرح.'},{status:401});
  try{
    const candidate=await nextCandidate();
    if(!candidate) return Response.json({done:true});
    const image=parseEmbedded(candidate.source);
    if(!image) return Response.json({error:'صيغة صورة قديمة غير مدعومة.'},{status:422});
    const hash=createHash('sha256').update(candidate.source).digest('hex');
    const blob=await put(`images/migrated/${hash}.${image.extension}`,image.body,{
      access:'public',
      contentType:image.contentType,
      addRandomSuffix:false,
      allowOverwrite:true,
      cacheControlMaxAge:60*60*24*365
    });
    const changed=await saveUrl(candidate,blob.url);
    return Response.json({done:false,migrated:changed===1,label:candidate.label});
  }catch(e){
    console.error('Embedded media migration error:',e);
    const message=String(e?.message||'');
    const setupProblem=message.includes('BLOB')||message.toLowerCase().includes('token')||message.toLowerCase().includes('store');
    return Response.json({error:setupProblem?'خدمة Vercel Blob غير مربوطة بالمشروع. اربطها ثم أعد المحاولة.':'تعذر نقل الصور القديمة. حاول مرة أخرى.'},{status:500});
  }
}
