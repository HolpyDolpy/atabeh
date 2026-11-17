import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin } from '../../../../lib/auth';
import { prisma } from '../../../../lib/db';
import { cleanImageValue } from '../../../../lib/imageInput';
import { sameOriginOrThrow } from '../../../../lib/security';

export async function POST(request){
 try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
 const form=await request.formData(),name=String(form.get('name')||'').trim().slice(0,120),city=String(form.get('city')||'').trim().slice(0,100),text=String(form.get('text')||'').trim().slice(0,2000),rating=Number(form.get('rating')),productId=String(form.get('productId')||'')||null;
 let photos;try{photos=[1,2,3].map(index=>String(form.get(`photo${index}`)||'').trim()).filter(Boolean).map(value=>cleanImageValue(value))}catch{return NextResponse.json({error:'أحد روابط الصور غير صالح.'},{status:400})}
 if(!name||!city||text.length<3||!Number.isInteger(rating)||rating<1||rating>5)return NextResponse.json({error:'أكمل بيانات التقييم بشكل صحيح.'},{status:400});
 await prisma.review.create({data:{name,city,text,rating,photos,productId,approved:form.get('approved')==='true'}});revalidateTag('reviews');revalidatePath('/');if(productId){const product=await prisma.product.findUnique({where:{id:productId},select:{slug:true}});if(product)revalidatePath(`/product/${product.slug}`)}return NextResponse.redirect(new URL('/admin/reviews',request.url),303);
}
