import { createHash } from 'crypto';
import { prisma } from '../../../../../lib/db';
import { requireAdmin } from '../../../../../lib/auth';
import { isEmbeddedImage } from '../../../../../lib/publicMedia';
import { putProductMedia } from '../../../../../lib/r2';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;

const DETAIL_PREFIX='__ATB_DETAIL__';
const MAX_MEDIA_BYTES=45*1024*1024;
const EXTENSIONS={
  'image/webp':'webp','image/jpeg':'jpg','image/png':'png',
  'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'
};

function isVercelBlob(value){
  try{
    const host=new URL(String(value||'')).hostname.toLowerCase();
    return host==='blob.vercel-storage.com'||host.endsWith('.blob.vercel-storage.com');
  }catch{return false}
}

function isOldMedia(value){
  return isEmbeddedImage(value)||isVercelBlob(value);
}

function parseEmbedded(source){
  const match=String(source||'').match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/is);
  if(!match) return null;
  const format=match[1].toLowerCase()==='jpg'?'jpeg':match[1].toLowerCase();
  const body=Buffer.from(match[2],'base64');
  return {body,contentType:`image/${format}`,extension:format==='jpeg'?'jpg':format};
}

async function loadMedia(source){
  const embedded=parseEmbedded(source);
  if(embedded) return embedded;
  if(!isVercelBlob(source)) return null;
  const response=await fetch(source,{redirect:'follow'});
  if(!response.ok) throw new Error(`MEDIA_DOWNLOAD_${response.status}`);
  const declaredSize=Number(response.headers.get('content-length')||0);
  if(declaredSize>MAX_MEDIA_BYTES) throw new Error('MEDIA_TOO_LARGE');
  const contentType=String(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  const extension=EXTENSIONS[contentType];
  if(!extension) throw new Error('MEDIA_TYPE_UNSUPPORTED');
  const body=Buffer.from(await response.arrayBuffer());
  if(!body.length||body.length>MAX_MEDIA_BYTES) throw new Error('MEDIA_TOO_LARGE');
  return {body,contentType,extension};
}

async function nextCandidate(){
  const oldImage={OR:[{image:{startsWith:'data:image/'}},{image:{contains:'blob.vercel-storage.com'}}]};
  const product=await prisma.product.findFirst({where:oldImage,select:{id:true,image:true}});
  if(product) return {kind:'product',id:product.id,source:product.image,label:'صورة منتج'};
  const category=await prisma.category.findFirst({where:oldImage,select:{id:true,image:true}});
  if(category) return {kind:'category',id:category.id,source:category.image,label:'صورة قسم'};
  const variant=await prisma.variant.findFirst({where:oldImage,select:{id:true,image:true}});
  if(variant) return {kind:'variant',id:variant.id,source:variant.image,label:'صورة سجادة فرعية'};

  for(const key of ['heroPoster','heroVideo']){
    const row=await prisma.siteSetting.findUnique({where:{key},select:{value:true}});
    if(isOldMedia(row?.value)) return {kind:key,source:row.value,label:key==='heroVideo'?'فيديو الواجهة':'غلاف الواجهة'};
  }

  const showcase=await prisma.siteSetting.findUnique({where:{key:'showcaseCards'},select:{value:true}});
  try{
    const cards=JSON.parse(showcase?.value||'[]');
    const index=Array.isArray(cards)?cards.findIndex(card=>isOldMedia(card?.image)):-1;
    if(index>=0) return {kind:'showcase',index,source:cards[index].image,original:showcase.value,cards,label:'صورة من أعمالنا'};
  }catch{}

  const products=await prisma.product.findMany({where:{gallery:{isEmpty:false}},select:{id:true,gallery:true}});
  for(const row of products){
    for(let index=0;index<row.gallery.length;index++){
      const item=row.gallery[index];
      if(isOldMedia(item)) return {kind:'gallery',id:row.id,index,source:item,gallery:row.gallery,label:'صورة معرض'};
      if(typeof item==='string'&&item.startsWith(DETAIL_PREFIX)){
        try{
          const payload=JSON.parse(item.slice(DETAIL_PREFIX.length));
          if(isOldMedia(payload?.image)) return {kind:'detail',id:row.id,index,source:payload.image,gallery:row.gallery,payload,label:'صورة تفاصيل'};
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
  if(candidate.kind==='heroPoster'||candidate.kind==='heroVideo') return (await prisma.siteSetting.updateMany({where:{key:candidate.kind,value:candidate.source},data:{value:url}})).count;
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
    const media=await loadMedia(candidate.source);
    if(!media) return Response.json({error:'صيغة الملف القديم غير مدعومة.'},{status:422});
    const hash=createHash('sha256').update(media.body).digest('hex');
    const folder=media.contentType.startsWith('video/')?'homepage/migrated':'images/migrated';
    const stored=await putProductMedia(`${folder}/${hash}.${media.extension}`,media.body,{
      contentType:media.contentType,
      metadata:{migratedFrom:isVercelBlob(candidate.source)?'vercel-blob':'database'}
    });
    const changed=await saveUrl(candidate,stored.url);
    return Response.json({done:false,migrated:changed===1,label:candidate.label});
  }catch(error){
    console.error('R2 media migration error:',error);
    const setup=String(error?.message||'').includes('R2_PRODUCT_MEDIA_NOT_CONFIGURED');
    return Response.json({error:setup?'خدمة Cloudflare R2 غير مهيأة بعد.':'تعذر نقل الملفات القديمة. حاول مرة أخرى.'},{status:setup?503:500});
  }
}
