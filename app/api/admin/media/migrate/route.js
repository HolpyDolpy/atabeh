import { createHash } from 'crypto';
import { prisma } from '../../../../../lib/db';
import { requireAdmin } from '../../../../../lib/auth';
import { isEmbeddedImage } from '../../../../../lib/publicMedia';
import { putProductMedia } from '../../../../../lib/r2';
import { sameOriginOrThrow } from '../../../../../lib/security';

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
  let response;
  try{response=await fetch(source,{redirect:'follow',signal:AbortSignal.timeout(12_000)})}
  catch{throw new Error('MEDIA_DOWNLOAD_FAILED')}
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

function candidateKey(candidate){
  return createHash('sha256')
    .update(`${candidate.kind}:${candidate.id||''}:${candidate.index??''}:${candidate.source||''}`)
    .digest('hex')
    .slice(0,24);
}

function availableCandidate(candidates,skipped){
  return candidates.find(candidate=>!skipped.has(candidateKey(candidate)))||null;
}

async function nextCandidate(skipped){
  const oldImage={OR:[{image:{startsWith:'data:image/'}},{image:{contains:'blob.vercel-storage.com'}}]};
  const products=await prisma.product.findMany({where:oldImage,select:{id:true,image:true},take:500});
  const product=availableCandidate(products.map(row=>({kind:'product',id:row.id,source:row.image,label:'صورة منتج'})),skipped);
  if(product) return product;
  const categories=await prisma.category.findMany({where:oldImage,select:{id:true,image:true},take:500});
  const category=availableCandidate(categories.map(row=>({kind:'category',id:row.id,source:row.image,label:'صورة قسم'})),skipped);
  if(category) return category;
  const variants=await prisma.variant.findMany({where:oldImage,select:{id:true,image:true},take:500});
  const variant=availableCandidate(variants.map(row=>({kind:'variant',id:row.id,source:row.image,label:'صورة سجادة فرعية'})),skipped);
  if(variant) return variant;

  for(const key of ['heroPoster','heroVideo']){
    const row=await prisma.siteSetting.findUnique({where:{key},select:{value:true}});
    const candidate={kind:key,source:row?.value,label:key==='heroVideo'?'فيديو الواجهة':'غلاف الواجهة'};
    if(isOldMedia(row?.value)&&!skipped.has(candidateKey(candidate))) return candidate;
  }

  const showcase=await prisma.siteSetting.findUnique({where:{key:'showcaseCards'},select:{value:true}});
  try{
    const cards=JSON.parse(showcase?.value||'[]');
    if(Array.isArray(cards)){
      for(let index=0;index<cards.length;index++){
        if(!isOldMedia(cards[index]?.image)) continue;
        const candidate={kind:'showcase',index,source:cards[index].image,original:showcase.value,cards,label:'صورة من أعمالنا'};
        if(!skipped.has(candidateKey(candidate))) return candidate;
      }
    }
  }catch{}

  const galleryProducts=await prisma.product.findMany({where:{gallery:{isEmpty:false}},select:{id:true,gallery:true}});
  for(const row of galleryProducts){
    for(let index=0;index<row.gallery.length;index++){
      const item=row.gallery[index];
      if(isOldMedia(item)){
        const candidate={kind:'gallery',id:row.id,index,source:item,gallery:row.gallery,label:'صورة معرض'};
        if(!skipped.has(candidateKey(candidate))) return candidate;
      }
      if(typeof item==='string'&&item.startsWith(DETAIL_PREFIX)){
        try{
          const payload=JSON.parse(item.slice(DETAIL_PREFIX.length));
          if(isOldMedia(payload?.image)){
            const candidate={kind:'detail',id:row.id,index,source:payload.image,gallery:row.gallery,payload,label:'صورة تفاصيل'};
            if(!skipped.has(candidateKey(candidate))) return candidate;
          }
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

export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return Response.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin()) return Response.json({error:'غير مصرح.'},{status:401});
  let candidate;
  try{
    const body=await request.json().catch(()=>({}));
    const skipped=new Set(Array.isArray(body?.skip)?body.skip.filter(value=>typeof value==='string').slice(0,1000):[]);
    candidate=await nextCandidate(skipped);
    if(!candidate) return Response.json({done:true});
    let media;
    try{media=await loadMedia(candidate.source)}
    catch(error){
      const code=String(error?.message||'');
      const recoverable=code.startsWith('MEDIA_DOWNLOAD_')||code==='MEDIA_TYPE_UNSUPPORTED'||code==='MEDIA_TOO_LARGE';
      if(recoverable){
        const reason=code==='MEDIA_TOO_LARGE'?'الملف القديم أكبر من الحد المسموح':
          code==='MEDIA_TYPE_UNSUPPORTED'?'صيغة الملف القديم غير مدعومة':
          code==='MEDIA_DOWNLOAD_403'||code==='MEDIA_DOWNLOAD_401'?'رابط Vercel القديم غير متاح أو انتهت صلاحيته':
          'تعذر تنزيل الملف من التخزين القديم';
        return Response.json({done:false,skipped:true,skip:candidateKey(candidate),label:candidate.label,reason});
      }
      throw error;
    }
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
    const rawCode=String(error?.code||'');
    const code=/^[A-Z0-9_]{2,80}$/.test(rawCode)?rawCode:setup?'R2_PRODUCT_MEDIA_NOT_CONFIGURED':'MIGRATION_FAILED';
    return Response.json({error:setup?'خدمة Cloudflare R2 غير مهيأة بعد.':'تعذر نقل الملفات القديمة. حاول مرة أخرى.',code,label:candidate?.label||null},{status:setup?503:500});
  }
}
