import { prisma } from '../../../../../lib/db';
import { isEmbeddedImage } from '../../../../../lib/publicMedia';
import { isLegacyMedia, legacyR2Key } from '../../../../../lib/legacyMediaKeys';
import { getProductMediaStorage } from '../../../../../lib/r2';
import { readCachedPublicImage, cachePublicImage } from '../../../../../lib/edgeMediaCache';

export const runtime='nodejs';
export const dynamic='force-dynamic';

function galleryImage(item,detailOnly=false){
  if(!detailOnly&&isLegacyMedia(item))return item;
  if(typeof item!=='string'||!item.startsWith('__ATB_DETAIL__'))return '';
  try{return JSON.parse(item.slice('__ATB_DETAIL__'.length))?.image||''}catch{return ''}
}

async function loadImage(type,id){
  if(type==='product')return (await prisma.product.findFirst({where:{id,active:true},select:{image:true}}))?.image;
  if(type==='category')return (await prisma.category.findFirst({where:{id,active:true},select:{image:true}}))?.image;
  if(type==='variant')return (await prisma.variant.findFirst({where:{id,active:true,product:{active:true}},select:{image:true}}))?.image;
  if(type==='site'&&(id==='heroPoster'||id==='heroVideo'))return (await prisma.siteSetting.findUnique({where:{key:id},select:{value:true}}))?.value;
  if(type==='showcase'){
    const item=await prisma.siteSetting.findUnique({where:{key:'showcaseCards'},select:{value:true}});
    try{return JSON.parse(item?.value||'[]')?.[Number(id)]?.image||''}catch{return ''}
  }
  if(type==='gallery'||type==='detail'){
    const colon=id.lastIndexOf(':');
    if(colon<1)return '';
    const idx=Number(id.slice(colon+1));
    if(!Number.isInteger(idx)||idx<0||idx>150)return '';
    const product=await prisma.product.findFirst({where:{id:id.slice(0,colon),active:true},select:{gallery:true}});
    return galleryImage(product?.gallery?.[idx],type==='detail');
  }
  return '';
}

async function migratedResponse(request,key){
  try{
    const {bucket}=await getProductMediaStorage();
    const object=await bucket.get(key,{onlyIf:request.headers,range:request.headers});
    if(!object)return null;
    const headers=new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag',object.httpEtag);
    headers.set('accept-ranges','bytes');
    headers.set('x-content-type-options','nosniff');
    headers.set('cache-control','public, max-age=31536000, immutable');
    if(!('body' in object))return new Response(null,{status:304,headers});
    let status=200;
    if(request.headers.has('range')&&object.range){
      const {offset,length,suffix}=object.range;
      const start=typeof offset==='number'?offset:typeof suffix==='number'?Math.max(0,object.size-suffix):0;
      const bytes=typeof length==='number'?length:object.size-start;
      if(bytes>0){
        const end=Math.min(object.size-1,start+bytes-1);
        headers.set('content-range',`bytes ${start}-${end}/${object.size}`);
        headers.set('content-length',String(end-start+1));
        status=206;
      }
    }
    if(status===200)headers.set('content-length',String(object.size));
    return new Response(request.method==='HEAD'?null:object.body,{status,headers});
  }catch(error){
    console.error('R2 legacy media lookup failed:',error?.message||error);
    return null; // Keep the original database media as a safe fallback.
  }
}

async function serve(request,{params}){
  const {type,id}=await params;
  const version=new URL(request.url).searchParams.get('v')||'';
  const key=legacyR2Key(type,id,version);
  if(!key)return new Response('Not found',{status:404});

  const cached=await readCachedPublicImage(request);
  if(cached)return cached;

  // Once a cron batch copies the object, requests hit private R2 first. No
  // PostgreSQL image query, Base64 decode or Vercel Blob transfer is needed.
  const migrated=await migratedResponse(request,key);
  if(migrated)return cachePublicImage(request,migrated);

  const source=await loadImage(type,id);
  if(!isLegacyMedia(source))return new Response('Not found',{status:404});
  if(!isEmbeddedImage(source)){
    // Before migration: still serve the legacy Vercel Blob image/video.
    return Response.redirect(source,302);
  }

  const match=source.match(/^data:image\/(jpeg|jpg|png|webp);base64,([\s\S]+)$/i);
  if(!match)return new Response('Not found',{status:404});
  const kind=match[1].toLowerCase()==='jpg'?'jpeg':match[1].toLowerCase();
  let body;
  try{body=Buffer.from(match[2],'base64')}catch{return new Response('Invalid image',{status:422})}
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{
    'content-type':`image/${kind}`,
    'content-length':String(body.byteLength),
    'cache-control':'public, max-age=60',
    'x-content-type-options':'nosniff'
  }});
}

export async function GET(request,context){return serve(request,context)}
export async function HEAD(request,context){return serve(request,context)}
