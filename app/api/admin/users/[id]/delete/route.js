import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'انتهت جلسة الإدارة. سجّل الدخول مجدداً.'},{status:401});
  const {id}=await params;
  try{
    const user=await prisma.user.findUnique({where:{id},select:{role:true}});
    if(!user)return NextResponse.json({error:'الحساب محذوف بالفعل. حدّث الصفحة.'},{status:404});
    if(user.role==='ADMIN'&&await prisma.user.count({where:{role:'ADMIN'}})<=1)
      return NextResponse.json({error:'أضف مديراً آخر قبل حذف حساب المدير الأخير.'},{status:409});
    await prisma.user.delete({where:{id}});
    return NextResponse.json({ok:true});
  }catch(error){
    if(error.code==='P2025')return NextResponse.json({error:'الحساب محذوف بالفعل. حدّث الصفحة.'},{status:404});
    console.error('User deletion failed',error);
    return NextResponse.json({error:'تعذر حذف الحساب. حاول مجدداً.'},{status:500});
  }
}
