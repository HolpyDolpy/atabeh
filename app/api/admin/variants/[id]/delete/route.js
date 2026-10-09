import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;const f=await request.formData();const productId=String(f.get('productId')||'');
  try{
    const used=await prisma.orderItem.count({where:{variantId:id}});
    if(used>0)return NextResponse.json({error:'هذا المقاس موجود داخل طلب سابق، لذلك لا يمكن حذفه. عطّل «نشط» لإخفائه من المتجر مع الحفاظ على الطلبات القديمة.'},{status:409});
    await prisma.variant.delete({where:{id}});
    return NextResponse.redirect(new URL(`/admin/products/${productId}`,request.url),303)
  }catch{return NextResponse.json({error:'تعذر حذف المقاس. جرّب إخفاءه بإلغاء «نشط» بدلاً من الحذف.'},{status:400})}
}
