import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;
  try{
    const variant=await prisma.variant.findUnique({where:{id},select:{productId:true}});
    if(!variant)return NextResponse.json({error:'هذا المقاس غير موجود أو تم حذفه مسبقاً.'},{status:404});
    await prisma.variant.delete({where:{id}});
    invalidateCatalog();
    const redirect=`/admin/products/${variant.productId}`;
    if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true,redirect});
    return NextResponse.redirect(new URL(redirect,request.url),303);
  }catch(err){
    console.error('variant delete failed',err);
    return NextResponse.json({error:'تعذر حذف المقاس الآن. حاول مرة أخرى.'},{status:400});
  }
}
