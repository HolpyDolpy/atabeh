import { NextResponse } from 'next/server';
import {requireAdmin} from '../../../../../../lib/auth';
import {prisma} from '../../../../../../lib/db';
import {sameOriginOrThrow} from '../../../../../../lib/security';
import {cleanImageValue} from '../../../../../../lib/imageInput';
import {invalidateCatalog} from '../../../../../../lib/cacheInvalidation';
export async function POST(request,{params}){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const {id}=await params;const f=await request.formData();let image=null;try{image=cleanImageValue(f.get('image'),{optional:true})}catch{return NextResponse.json({error:'الصورة غير صالحة أو كبيرة جداً.'},{status:400})}
  const data={name:String(f.get('name')||'').trim().slice(0,100),image,sortOrder:Number(f.get('sortOrder')||0),active:f.get('active')==='true'};
  if(!data.name)return NextResponse.json({error:'اكتب اسم النوع.'},{status:400});if(!data.image)return NextResponse.json({error:'أضف صورة أساسية للنوع.'},{status:400});if(!Number.isInteger(data.sortOrder))return NextResponse.json({error:'قيمة الترتيب غير صحيحة.'},{status:400});
  try{await prisma.category.update({where:{id},data});invalidateCatalog();return request.headers.get('x-requested-with')==='fetch'?NextResponse.json({ok:true}):NextResponse.redirect(new URL('/admin/categories',request.url),303)}catch{return NextResponse.json({error:'تعذر حفظ النوع.'},{status:400})}
}
