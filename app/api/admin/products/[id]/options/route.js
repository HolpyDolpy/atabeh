import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { setProductOptions } from '../../../../../../lib/variantDetails';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params,f=await request.formData();
  const patternEnabled=f.get('patternEnabled')==='true',thicknessEnabled=f.get('thicknessEnabled')==='true';
  let thicknesses=[];try{thicknesses=JSON.parse(String(f.get('thicknesses')||'[]'))}catch{return NextResponse.json({error:'تعذر قراءة خيارات السماكة.'},{status:400})}
  if(!Array.isArray(thicknesses)||thicknesses.length>20)return NextResponse.json({error:'يمكن إضافة 20 خيار سماكة كحد أقصى.'},{status:400});
  thicknesses=thicknesses.map(x=>({label:String(x?.label||'').trim().slice(0,80),price:Number(x?.price)}));
  if(thicknessEnabled&&!thicknesses.length)return NextResponse.json({error:'أضف سماكة واحدة على الأقل مع سعرها.'},{status:400});
  if(thicknessEnabled&&thicknesses.some(x=>!x.label||!Number.isFinite(x.price)||x.price<0))return NextResponse.json({error:'كل سماكة تحتاج اسماً وسعراً صحيحاً للمتر المربع.'},{status:400});
  if(new Set(thicknesses.map(x=>x.label)).size!==thicknesses.length)return NextResponse.json({error:'لا يمكن تكرار اسم السماكة.'},{status:400});
  const product=await prisma.product.findUnique({where:{id},select:{gallery:true}});
  if(!product)return NextResponse.json({error:'المنتج غير موجود.'},{status:404});
  await prisma.product.update({where:{id},data:{gallery:setProductOptions(product.gallery,{patternEnabled,thicknessEnabled,thicknesses})}});
  return NextResponse.json({ok:true});
}
