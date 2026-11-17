import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});const {id}=await params,form=await request.formData(),review=await prisma.review.update({where:{id},data:{approved:form.get('approved')==='true'},select:{product:{select:{slug:true}}}});revalidateTag('reviews');revalidatePath('/');if(review.product?.slug)revalidatePath(`/product/${review.product.slug}`);return NextResponse.redirect(new URL('/admin/reviews',request.url),303)}
