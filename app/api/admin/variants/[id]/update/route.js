import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { cleanImageValue } from '../../../../../../lib/imageInput';
import { parseCarpetSizeMeters } from '../../../../../../lib/pricing';
import { detailKey, parseDetailEntries, setDetailEntry } from '../../../../../../lib/variantDetails';
import { invalidateCatalog } from '../../../../../../lib/cacheInvalidation';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params,f=await request.formData();
  const productId=String(f.get('productId')||'');
  const price=Number(f.get('price')),stock=Number(f.get('stock'));
  const size=String(f.get('size')||'').trim().slice(0,80);
  const color=String(f.get('color')||'').trim().slice(0,80)||null;
  const pattern=String(f.get('pattern')||'').trim().slice(0,120)||null;
  const colorHex=String(f.get('colorHex')||'').trim().slice(0,20)||null;
  let image=null,detailImage=null;
  try{image=cleanImageValue(f.get('image'),{optional:true});detailImage=cleanImageValue(f.get('detailImage'),{optional:true})}catch{return NextResponse.json({error:'إحدى الصور غير صالحة أو كبيرة جداً.'},{status:400})}
  if(!productId)return NextResponse.json({error:'معرف المنتج مفقود.'},{status:400});
  if(!color)return NextResponse.json({error:'اسم اللون مطلوب.'},{status:400});
  if(!parseCarpetSizeMeters(size))return NextResponse.json({error:'المقاس غير صحيح.'},{status:400});
  if(!Number.isFinite(price)||price<0)return NextResponse.json({error:'أدخل سعر متر مربع صحيحاً.'},{status:400});
  if(!Number.isInteger(stock)||stock<0)return NextResponse.json({error:'أدخل مخزوناً صحيحاً.'},{status:400});

  const [current,product]=await Promise.all([prisma.variant.findUnique({where:{id}}),prisma.product.findUnique({where:{id:productId},select:{gallery:true}})]);
  if(!current||!product)return NextResponse.json({error:'الخيار غير موجود.'},{status:404});
  const other=await prisma.variant.findFirst({where:{productId,color,pattern,image:{not:null},NOT:{id}}});
  const comboImage=image||other?.image||current.image;
  if(!comboImage)return NextResponse.json({error:'أضف صورة لهذا اللون/النقشة.'},{status:400});

  try{
    const ops=[prisma.variant.update({where:{id},data:{size,color,pattern,colorHex,image:comboImage,price,stock,active:f.get('active')==='true'}})];
    if(image)ops.push(prisma.variant.updateMany({where:{productId,color,pattern},data:{image,colorHex}}));
    const oldDetails=parseDetailEntries(product.gallery||[]);
    const inheritedDetail=oldDetails.get(detailKey(current.color||'',current.pattern||''))||'';
    const finalDetail=detailImage||inheritedDetail;
    if(finalDetail){
      let nextGallery=product.gallery;
      if(detailKey(current.color||'',current.pattern||'')!==detailKey(color||'',pattern||''))nextGallery=setDetailEntry(nextGallery,current.color||'',current.pattern||'','');
      nextGallery=setDetailEntry(nextGallery,color||'',pattern||'',finalDetail);
      ops.push(prisma.product.update({where:{id:productId},data:{gallery:nextGallery}}));
    }
    await prisma.$transaction(ops);
    invalidateCatalog();
    return NextResponse.redirect(new URL(`/admin/products/${productId}`,request.url),303)
  }catch{return NextResponse.json({error:'تعذر حفظ الخيار.'},{status:400})}
}
