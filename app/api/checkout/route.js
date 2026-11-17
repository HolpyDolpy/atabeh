import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { checkoutSchema } from '../../../lib/validators';
import { clientIp, rateLimit, sameOriginOrThrow, sha256 } from '../../../lib/security';
import { calculateCarpetPrice } from '../../../lib/pricing';
import { calculateShippingFee } from '../../../lib/shipping';
import { parseCustomSizeConfig, parseProductOptions } from '../../../lib/variantDetails';
import { invalidateCatalog } from '../../../lib/cacheInvalidation';
import { aggregateVariantQuantities, reserveOrderInventory } from '../../../lib/orderInventory';
import { beginRouteTiming } from '../../../lib/routeTiming';

function orderCode(){return `ATB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`}
export async function POST(request){
  const endTiming=beginRouteTiming('/api/checkout');
  try{
  try{sameOriginOrThrow(request);}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  let body;try{body=await request.json()}catch{return NextResponse.json({error:'تعذر قراءة بيانات الطلب.'},{status:400})}
  const parsed=checkoutSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:'يرجى تعبئة جميع بيانات الطلب المطلوبة بشكل صحيح.'},{status:400});
  const ip=clientIp(request);const rl=await rateLimit(`checkout:${sha256(ip)}`,{limit:10,windowMs:10*60*1000});if(!rl.allowed)return NextResponse.json({error:'طلبات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.'},{status:429});
  try{
    const result=await prisma.$transaction(async tx=>{
      let subtotal=0;const items=[];
      const requestedQuantities=aggregateVariantQuantities(parsed.data.items);
      const variants=new Map();
      for(const requested of parsed.data.items){
        let variant=variants.get(requested.variantId);
        if(!variant){
          variant=await tx.variant.findUnique({where:{id:requested.variantId},include:{product:true}});
          if(variant)variants.set(requested.variantId,variant);
        }
        if(!variant||!variant.active||!variant.product.active||variant.productId!==requested.productId) throw new Error('INVALID_ITEM');
        if(variant.stock<(requestedQuantities.get(requested.variantId)||0)) throw new Error('OUT_OF_STOCK');
        const hasCustom=requested.customWidth!==undefined||requested.customLength!==undefined;
        const customConfig=parseCustomSizeConfig(variant.product.gallery);
        const productOptions=parseProductOptions(variant.product.gallery);
        if(productOptions.simpleProductEnabled&&variant.sku!==productOptions.simpleVariantSku)throw new Error('INVALID_ITEM');
        if(productOptions.simpleProductEnabled&&!hasCustom)throw new Error('INVALID_CUSTOM_SIZE');
        if(hasCustom&&!customConfig.enabled)throw new Error('INVALID_CUSTOM_SIZE');
        if(hasCustom&&(requested.customWidth===undefined||requested.customLength===undefined))throw new Error('INVALID_CUSTOM_SIZE');
        if(hasCustom){const w=requested.customWidth,l=requested.customLength,widthValid=customConfig.widthMode==='fixed'?Math.abs(w-customConfig.fixedWidth)<0.0001:w>=customConfig.minWidth&&w<=customConfig.maxWidth,lengthValid=customConfig.lengthMode==='fixed'?Math.abs(l-customConfig.fixedLength)<0.0001:l>=customConfig.minLength&&l<=customConfig.maxLength;if(!widthValid||!lengthValid)throw new Error('INVALID_CUSTOM_SIZE')}
        const orderSize=hasCustom?`${requested.customWidth}x${requested.customLength}`:variant.size;
        const thickness=productOptions.thicknessEnabled?productOptions.thicknesses.find(x=>x.label===requested.thickness):null;
        if(productOptions.thicknessEnabled&&!thickness)throw new Error('INVALID_THICKNESS');
        if(!productOptions.thicknessEnabled&&requested.thickness)throw new Error('INVALID_THICKNESS');
        const pricing=calculateCarpetPrice(orderSize,thickness?thickness.price:variant.price);
        if(!pricing) throw new Error('INVALID_SIZE');
        const unit=pricing.total;const line=unit*requested.quantity;subtotal+=line;
        const orderPattern=[productOptions.patternEnabled?variant.pattern:null,thickness?`السماكة: ${thickness.label}`:null].filter(Boolean).join(' • ')||null;
        items.push({productId:variant.productId,variantId:variant.id,sku:variant.sku,name:variant.product.name,size:orderSize,color:variant.color,pattern:orderPattern,quantity:requested.quantity,unitPrice:unit,lineTotal:line});
      }
      subtotal=Math.round(subtotal);
      const shipping=calculateShippingFee(parsed.data.shippingZone, parsed.data.city);const total=subtotal+shipping;
      await reserveOrderInventory(tx,parsed.data.items);
      const order=await tx.order.create({data:{orderNumber:orderCode(),customerName:parsed.data.customerName,email:parsed.data.email.toLowerCase(),phone:parsed.data.phone,addressLine1:parsed.data.addressLine1,addressLine2:parsed.data.addressLine2||null,city:parsed.data.city,notes:parsed.data.notes||null,subtotal,shipping,total,items:{create:items}}});
      return order;
    },{isolationLevel:'Serializable'});
    const saved=await prisma.order.findUnique({where:{id:result.id},include:{items:true}});
    invalidateCatalog();
    return NextResponse.json({
      ok:true,
      orderNumber:result.orderNumber,
      subtotal:Number(result.subtotal),
      shipping:Number(result.shipping),
      total:Number(result.total),
      currency:result.currency || 'ILS',
      items:(saved?.items || []).map(i=>({name:i.name,color:i.color,pattern:i.pattern,size:i.size,quantity:i.quantity,unitPrice:Number(i.unitPrice),lineTotal:Number(i.lineTotal)}))
    });
  }catch(err){
    if(err.message==='OUT_OF_STOCK')return NextResponse.json({error:'أحد المنتجات لم يعد متوفراً بالكمية المطلوبة.'},{status:409});
    if(err.message==='INVALID_SIZE')return NextResponse.json({error:'أحد المقاسات غير صالح للحساب. تواصل مع الإدارة.'},{status:409});
    if(err.message==='INVALID_CUSTOM_SIZE')return NextResponse.json({error:'القياس الخاص غير مسموح أو خارج الحدود المتاحة.'},{status:409});
    if(err.message==='INVALID_THICKNESS')return NextResponse.json({error:'خيار السماكة غير متاح لهذا المنتج.'},{status:409});
    if(err.message==='INVALID_SHIPPING_ZONE')return NextResponse.json({error:'يرجى اختيار منطقة توصيل صحيحة.'},{status:400});
    if(err.message==='INVALID_ITEM')return NextResponse.json({error:'أحد عناصر السلة لم يعد متاحاً.'},{status:409});
    return NextResponse.json({error:'تعذر إنشاء الطلب. حاول مرة أخرى.'},{status:400})
  }
  }finally{endTiming()}
}
