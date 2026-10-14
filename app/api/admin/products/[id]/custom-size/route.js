import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { setCustomSizeConfig } from '../../../../../../lib/variantDetails';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params,f=await request.formData(),enabled=f.get('customSizeEnabled')==='true';
  const values={customSizeMinWidth:Number(f.get('customSizeMinWidth')),customSizeMaxWidth:Number(f.get('customSizeMaxWidth')),customSizeMinLength:Number(f.get('customSizeMinLength')),customSizeMaxLength:Number(f.get('customSizeMaxLength'))};
  if(enabled&&(!Object.values(values).every(Number.isFinite)||values.customSizeMinWidth<=0||values.customSizeMinLength<=0||values.customSizeMaxWidth<values.customSizeMinWidth||values.customSizeMaxLength<values.customSizeMinLength||values.customSizeMaxWidth>20||values.customSizeMaxLength>50))return NextResponse.json({error:'حدود القياس الخاص غير صحيحة.'},{status:400});
  const product=await prisma.product.findUnique({where:{id},select:{gallery:true}});
  if(!product)return NextResponse.json({error:'المنتج غير موجود.'},{status:404});
  const config={enabled,minWidth:values.customSizeMinWidth,maxWidth:values.customSizeMaxWidth,minLength:values.customSizeMinLength,maxLength:values.customSizeMaxLength};
  await prisma.product.update({where:{id},data:{gallery:setCustomSizeConfig(product.gallery,config)}});
  return NextResponse.redirect(new URL(`/admin/products/${id}`,request.url),303);
}
