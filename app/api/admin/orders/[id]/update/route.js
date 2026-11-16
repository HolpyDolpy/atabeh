import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';
import { prisma } from '../../../../../../lib/db';
import { inventoryTransition, reserveOrderInventory, restoreOrderInventory } from '../../../../../../lib/orderInventory';
import { sameOriginOrThrow } from '../../../../../../lib/security';

const allowed=new Set(['PENDING','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED']);

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'Forbidden'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await params;
  const form=await request.formData();
  const status=String(form.get('status')||'');
  if(!allowed.has(status))return NextResponse.json({error:'Invalid status'},{status:400});

  try{
    await prisma.$transaction(async tx=>{
      const existing=await tx.order.findUnique({where:{id},select:{status:true,items:{select:{variantId:true,quantity:true}}}});
      if(!existing)throw new Error('ORDER_NOT_FOUND');
      const transition=inventoryTransition(existing.status,status);
      if(transition==='RESTORE')await restoreOrderInventory(tx,existing.items);
      if(transition==='RESERVE')await reserveOrderInventory(tx,existing.items);
      await tx.order.update({
        where:{id},
        data:{
          customerName:String(form.get('customerName')||'').trim().slice(0,120),
          phone:String(form.get('phone')||'').trim().slice(0,30),
          email:String(form.get('email')||'').trim().slice(0,254),
          city:String(form.get('city')||'').trim().slice(0,80),
          addressLine1:String(form.get('addressLine1')||'').trim().slice(0,180),
          notes:String(form.get('notes')||'').trim().slice(0,1000)||null,
          status,
          paymentRef:String(form.get('paymentRef')||'').trim().slice(0,300)||null
        }
      });
    },{isolationLevel:'Serializable'});
    invalidateCatalog();
    return NextResponse.redirect(new URL(`/admin/orders/${id}`,request.url),303);
  }catch(error){
    if(error?.message==='OUT_OF_STOCK')return NextResponse.json({error:'لا توجد كمية كافية لإعادة تفعيل الطلب.'},{status:409});
    if(error?.message==='ORDER_NOT_FOUND')return NextResponse.json({error:'Order not found'},{status:404});
    console.error('order update failed',error);
    return NextResponse.json({error:'Could not update order'},{status:400});
  }
}
