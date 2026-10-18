import { NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/db';
import { isEmbeddedImage } from '../../../../../lib/publicMedia';

export const dynamic='force-dynamic';
export const runtime='nodejs';

function galleryImage(item,detailOnly=false){
  if(!detailOnly&&isEmbeddedImage(item)) return item;
  if(typeof item!=='string'||!item.startsWith('__ATB_DETAIL__')) return '';
  try{return JSON.parse(item.slice('__ATB_DETAIL__'.length))?.image||''}catch{return ''}
}

async function loadImage(type,id){
  if(type==='product') return (await prisma.product.findFirst({where:{id,active:true},select:{image:true}}))?.image;
  if(type==='category') return (await prisma.category.findFirst({where:{id,active:true},select:{image:true}}))?.image;
  if(type==='variant') return (await prisma.variant.findFirst({where:{id,active:true,product:{active:true}},select:{image:true}}))?.image;
  if(type==='site'&&id==='heroPoster') return (await prisma.siteSetting.findUnique({where:{key:'heroPoster'},select:{value:true}}))?.value;
  if(type==='showcase'){
    const row=await prisma.siteSetting.findUnique({where:{key:'showcaseCards'},select:{value:true}});
    try{return JSON.parse(row?.value||'[]')?.[Number(id)]?.image||''}catch{return ''}
  }
  if(type==='gallery'||type==='detail'){
    const separator=id.lastIndexOf(':');
    if(separator<1) return '';
    const productId=id.slice(0,separator),index=Number(id.slice(separator+1));
    if(!Number.isInteger(index)||index<0||index>100) return '';
    const product=await prisma.product.findFirst({where:{id:productId,active:true},select:{gallery:true}});
    return galleryImage(product?.gallery?.[index],type==='detail');
  }
  return '';
}

export async function GET(request,{params}){
  // An immutable, versioned media URL is safe to cache at the edge. Avoid
  // repeatedly querying PostgreSQL and decoding legacy base64 on hot paths.
  // Cache API is best effort and unavailable during Node.js development.
  const requestUrl=new URL(request.url);
  const cacheable=request.method==='GET' && requestUrl.searchParams.has('v');
  const edgeCache=cacheable&&typeof caches!=='undefined'?caches.default:null;
  if(edgeCache){
    try{
      const hit=await edgeCache.match(request);
      if(hit) return hit;
    }catch(error){console.warn('Media cache lookup failed:',error?.message||error)}
  }
  const {type,id}=await params;
  const source=await loadImage(String(type||''),String(id||''));
  if(!isEmbeddedImage(source)) return new NextResponse('Not found',{status:404});
  const match=String(source).match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/is);
  if(!match) return new NextResponse('Not found',{status:404});
  const mime=match[1].toLowerCase()==='jpg'?'jpeg':match[1].toLowerCase();
  let body;
  try{body=Buffer.from(match[2],'base64')}catch{return new NextResponse('Invalid image',{status:422})}
  const response=new NextResponse(body,{headers:{
    'Content-Type':`image/${mime}`,
    'Content-Length':String(body.length),
    'Cache-Control':'public, max-age=31536000, immutable',
    'CDN-Cache-Control':'public, max-age=31536000, immutable',
    'Vercel-CDN-Cache-Control':'public, max-age=31536000, immutable',
    'X-Content-Type-Options':'nosniff'
  }});
  if(edgeCache){
    // Best-effort write. Avoid blocking a successful image response if the
    // Worker is configured without Cache API support.
    try{await edgeCache.put(request,response.clone())}
    catch(error){console.warn('Media cache write failed:',error?.message||error)}
  }
  return response;
}
