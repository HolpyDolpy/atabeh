import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'انتهت جلسة الإدارة. سجّل الدخول مجدداً.'},{status:401});
  const {id}=await params;
  try{
    await prisma.order.delete({where:{id}});
    return NextResponse.json({ok:true});
  }catch(error){
    if(error.code==='P2025')return NextResponse.json({error:'الطلب محذوف بالفعل. حدّث الصفحة.'},{status:404});
    console.error('Order deletion failed',error);
    return NextResponse.json({error:'تعذر حذف الطلب. حاول مجدداً.'},{status:500});
  }
}
