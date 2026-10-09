import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;
  try{
    await prisma.order.delete({where:{id}});
    if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true,redirect:'/admin/orders'});
    return NextResponse.redirect(new URL('/admin/orders',request.url),303);
  }catch(err){
    console.error('order delete failed',err);
    return NextResponse.json({error:'تعذر حذف الطلب الآن. حاول مرة أخرى.'},{status:400});
  }
}
