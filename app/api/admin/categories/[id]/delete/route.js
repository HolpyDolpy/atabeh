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
    await prisma.category.delete({where:{id}});
    invalidateCatalog();
    if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true,redirect:'/admin/categories'});
    return NextResponse.redirect(new URL('/admin/categories',request.url),303);
  }catch(err){
    console.error('category delete failed',err);
    return NextResponse.json({error:'تعذر حذف النوع الآن. حدّث قاعدة البيانات ثم حاول مرة أخرى.'},{status:400});
  }
}
