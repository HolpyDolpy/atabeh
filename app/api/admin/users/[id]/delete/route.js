import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  const admin=await requireAdmin();
  if(!admin)return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;
  try{
    await prisma.user.delete({where:{id}});
    const deletingSelf=id===admin.id;
    const redirect=deletingSelf?'/admin-access':'/admin/users';
    if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true,redirect,deletingSelf});
    return NextResponse.redirect(new URL(redirect,request.url),303);
  }catch(err){
    console.error('user delete failed',err);
    return NextResponse.json({error:'تعذر حذف الحساب الآن. حاول مرة أخرى.'},{status:400});
  }
}
