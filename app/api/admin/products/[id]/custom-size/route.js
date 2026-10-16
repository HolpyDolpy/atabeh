import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { parseProductOptions, setCustomSizeConfig } from '../../../../../../lib/variantDetails';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params,f=await request.formData(),enabled=f.get('customSizeEnabled')==='true';
  const values={customSizeMinWidth:Number(f.get('customSizeMinWidth')),customSizeMaxWidth:Number(f.get('customSizeMaxWidth')),customSizeMinLength:Number(f.get('customSizeMinLength')),customSizeMaxLength:Number(f.get('customSizeMaxLength'))};
  const widthMode=f.get('customSizeWidthMode')==='fixed'?'fixed':'flexible',lengthMode=f.get('customSizeLengthMode')==='fixed'?'fixed':'flexible',fixedWidth=Number(f.get('customSizeFixedWidth')),fixedLength=Number(f.get('customSizeFixedLength'));
  if(enabled&&!Object.values(values).every(Number.isFinite))return NextResponse.json({error:'اكتب رقماً صحيحاً في جميع حقول القياس.'},{status:400});
  if(enabled&&(values.customSizeMinWidth<=0||values.customSizeMinLength<=0))return NextResponse.json({error:'أقل عرض وأقل طول يجب أن يكونا أكبر من صفر.'},{status:400});
  if(enabled&&values.customSizeMaxWidth<values.customSizeMinWidth)return NextResponse.json({error:'أكبر عرض يجب أن يكون مساوياً لأقل عرض أو أكبر منه.'},{status:400});
  if(enabled&&values.customSizeMaxLength<values.customSizeMinLength)return NextResponse.json({error:'أكبر طول يجب أن يكون مساوياً لأقل طول أو أكبر منه.'},{status:400});
  if(enabled&&values.customSizeMaxWidth>20)return NextResponse.json({error:'أكبر عرض مسموح هو 20 متراً.'},{status:400});
  if(enabled&&values.customSizeMaxLength>50)return NextResponse.json({error:'أكبر طول مسموح هو 50 متراً.'},{status:400});
  if(enabled&&widthMode==='fixed'&&(!Number.isFinite(fixedWidth)||fixedWidth<=0||fixedWidth>20))return NextResponse.json({error:'العرض الثابت يجب أن يكون أكبر من صفر ولا يزيد عن 20 متراً.'},{status:400});
  if(enabled&&lengthMode==='fixed'&&(!Number.isFinite(fixedLength)||fixedLength<=0||fixedLength>50))return NextResponse.json({error:'الطول الثابت يجب أن يكون أكبر من صفر ولا يزيد عن 50 متراً.'},{status:400});
  const product=await prisma.product.findUnique({where:{id},select:{gallery:true}});
  if(!product)return NextResponse.json({error:'المنتج غير موجود.'},{status:404});
  if(!enabled&&parseProductOptions(product.gallery).simpleProductEnabled)return NextResponse.json({error:'لا يمكن إيقاف القياس الخاص أثناء تفعيل وضع المنتج البسيط.'},{status:400});
  const config={enabled,minWidth:values.customSizeMinWidth,maxWidth:values.customSizeMaxWidth,minLength:values.customSizeMinLength,maxLength:values.customSizeMaxLength,widthMode,lengthMode,fixedWidth:widthMode==='fixed'?fixedWidth:values.customSizeMinWidth,fixedLength:lengthMode==='fixed'?fixedLength:values.customSizeMinLength};
  await prisma.product.update({where:{id},data:{gallery:setCustomSizeConfig(product.gallery,config)}});
  invalidateCatalog();
  if(request.headers.get('x-requested-with')==='fetch')return NextResponse.json({ok:true});
  return NextResponse.redirect(new URL(`/admin/products/${id}`,request.url),303);
}
