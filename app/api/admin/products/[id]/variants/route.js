import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { cleanImageValue } from '../../../../../../lib/imageInput';
import { parseCarpetSizeMeters } from '../../../../../../lib/pricing';
function sku(){return `AT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`}
export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;const f=await request.formData();const price=Number(f.get('price')),stock=Number(f.get('stock'));const size=String(f.get('size')||'').trim().slice(0,80);const color=String(f.get('color')||'').trim().slice(0,80)||null;const pattern=String(f.get('pattern')||'').trim().slice(0,120)||null;const colorHex=String(f.get('colorHex')||'').trim().slice(0,20)||null;
  let image=null;try{image=cleanImageValue(f.get('image'),{optional:true})}catch{return NextResponse.json({error:'الصورة غير صالحة أو كبيرة جداً.'},{status:400})}
  if(!parseCarpetSizeMeters(size))return NextResponse.json({error:'اختر مقاساً صحيحاً.'},{status:400});if(!Number.isFinite(price)||price<0)return NextResponse.json({error:'أدخل سعر متر مربع صحيحاً.'},{status:400});if(!Number.isInteger(stock)||stock<0)return NextResponse.json({error:'أدخل مخزوناً صحيحاً.'},{status:400});
  const combo=await prisma.variant.findFirst({where:{productId:id,color,pattern,image:{not:null}}}); if(!image&&!combo?.image)return NextResponse.json({error:'أضف صورة لهذا اللون/النقشة. ستُستخدم نفس الصورة تلقائياً لكل المقاسات التابعة لهما.'},{status:400}); const comboImage=image||combo.image;
  try{const created=await prisma.variant.create({data:{productId:id,sku:sku(),size,color,colorHex,pattern,image:comboImage,price,stock,active:true}});if(image)await prisma.variant.updateMany({where:{productId:id,color,pattern},data:{image}});return request.headers.get('x-requested-with')==='fetch'?NextResponse.json({ok:true,id:created.id}):NextResponse.redirect(new URL(`/admin/products/${id}`,request.url),303)}catch{return NextResponse.json({error:'تعذر إضافة الخيار. حاول مرة أخرى.'},{status:400})}
}
