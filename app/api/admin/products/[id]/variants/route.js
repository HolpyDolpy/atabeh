import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { cleanImageValue } from '../../../../../../lib/imageInput';
import { parseCarpetSizeMeters } from '../../../../../../lib/pricing';
import { setDetailEntry } from '../../../../../../lib/variantDetails';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';

function sku(){return `AT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`}

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});

  const {id}=await params;
  const f=await request.formData();
  const product=await prisma.product.findUnique({where:{id},select:{id:true,basePrice:true,gallery:true}});
  if(!product)return NextResponse.json({error:'المنتج غير موجود.'},{status:404});

  const rawSizes=f.getAll('sizes').map(v=>String(v||'').trim().slice(0,80)).filter(Boolean);
  const sizes=[...new Set(rawSizes)];
  const color=String(f.get('color')||'').trim().slice(0,80)||null;
  const pattern=String(f.get('pattern')||'').trim().slice(0,120)||null;
  const colorHex=String(f.get('colorHex')||'').trim().slice(0,20)||null;
  const stock=Number(f.get('stock'));

  let image=null,detailImage=null;
  try{
    image=cleanImageValue(f.get('image'),{optional:false});
    detailImage=cleanImageValue(f.get('detailImage'),{optional:true});
  }catch{return NextResponse.json({error:'إحدى الصور غير صالحة أو كبيرة جداً.'},{status:400})}

  if(!color)return NextResponse.json({error:'اكتب اسم اللون لهذه السجادة.'},{status:400});
  if(sizes.length===0)return NextResponse.json({error:'اختر مقاساً واحداً على الأقل.'},{status:400});
  if(sizes.some(size=>!parseCarpetSizeMeters(size)))return NextResponse.json({error:'يوجد مقاس غير صحيح. استخدم صيغة مثل 1.60x2.30.'},{status:400});
  if(!Number.isInteger(stock)||stock<0)return NextResponse.json({error:'أدخل مخزوناً صحيحاً.'},{status:400});

  const existing=await prisma.variant.findMany({where:{productId:id,color,pattern,size:{in:sizes}},select:{size:true}});
  if(existing.length)return NextResponse.json({error:`هذه السجادة تحتوي مسبقاً على المقاس/المقاسات: ${existing.map(v=>v.size).join('، ')}`},{status:409});

  try{
    const ops=sizes.map(size=>prisma.variant.create({data:{productId:id,sku:sku(),size,color,colorHex,pattern,image,price:product.basePrice,stock,active:true}}));
    if(detailImage)ops.push(prisma.product.update({where:{id},data:{gallery:setDetailEntry(product.gallery,color,pattern,detailImage)}}));
    await prisma.$transaction(ops);
    invalidateCatalog();
    return request.headers.get('x-requested-with')==='fetch'
      ?NextResponse.json({ok:true,count:sizes.length})
      :NextResponse.redirect(new URL(`/admin/products/${id}`,request.url),303);
  }catch{return NextResponse.json({error:'تعذر إضافة السجادة. حاول مرة أخرى.'},{status:400})}
}
