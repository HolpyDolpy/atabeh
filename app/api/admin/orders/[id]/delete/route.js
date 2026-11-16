import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';
import { prisma } from '../../../../../../lib/db';
import { RESTOCKED_ORDER_STATUSES, restoreOrderInventory } from '../../../../../../lib/orderInventory';
import { sameOriginOrThrow } from '../../../../../../lib/security';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;
  try{
    await prisma.$transaction(async tx=>{
      const order=await tx.order.findUnique({where:{id},select:{status:true,items:{select:{variantId:true,quantity:true}}}});
      if(!order)throw new Error('ORDER_NOT_FOUND');
      if(!RESTOCKED_ORDER_STATUSES.has(order.status))await restoreOrderInventory(tx,order.items);
      await tx.order.delete({where:{id}});
    },{isolationLevel:'Serializable'});
    invalidateCatalog();
    if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true,redirect:'/admin/orders'});
    return NextResponse.redirect(new URL('/admin/orders',request.url),303);
  }catch(error){
    if(error?.message==='ORDER_NOT_FOUND')return NextResponse.json({error:'الطلب غير موجود.'},{status:404});
    console.error('order delete failed',error);
    return NextResponse.json({error:'تعذر حذف الطلب الآن. حاول مرة أخرى.'},{status:400});
  }
}
