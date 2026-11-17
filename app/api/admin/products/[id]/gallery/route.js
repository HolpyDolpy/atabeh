import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { cleanImageValue } from '../../../../../../lib/imageInput';
import { setGalleryImages } from '../../../../../../lib/productGallery';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
 try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
 if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
 const {id}=await params,payload=await request.json().catch(()=>null),raw=Array.isArray(payload?.images)?payload.images:[];
 if(raw.length>20)return NextResponse.json({error:'الحد الأقصى 20 صورة.'},{status:400});
 let images;try{images=raw.map(item=>({src:cleanImageValue(item?.src),alt:String(item?.alt||'').trim().slice(0,180)}))}catch{return NextResponse.json({error:'إحدى الصور غير صالحة.'},{status:400})}
 if(images.some(image=>!image.src||image.alt.length<2))return NextResponse.json({error:'النص البديل مطلوب لكل صورة.'},{status:400});
 const product=await prisma.product.findUnique({where:{id},select:{gallery:true,slug:true}});if(!product)return NextResponse.json({error:'المنتج غير موجود.'},{status:404});
 await prisma.product.update({where:{id},data:{gallery:setGalleryImages(product.gallery,images)}});invalidateCatalog(product.slug);return NextResponse.json({ok:true});
}
