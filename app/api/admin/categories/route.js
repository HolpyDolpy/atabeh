import { NextResponse } from 'next/server';
import {requireAdmin} from '../../../../lib/auth';
import {prisma} from '../../../../lib/db';
import {sameOriginOrThrow} from '../../../../lib/security';
import {cleanImageValue} from '../../../../lib/imageInput';
import {invalidateCatalog} from '../../../../lib/cacheInvalidation';
function makeSlug(name){const base=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70);return base||`type-${Date.now().toString(36)}`}
export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'غير مصرح.'},{status:401});
  const f=await request.formData(); const name=String(f.get('name')||'').trim().slice(0,100),sortOrder=Number(f.get('sortOrder')||0);
  let image=null;try{image=cleanImageValue(f.get('image'),{optional:true})}catch{return NextResponse.json({error:'الصورة غير صالحة أو كبيرة جداً.'},{status:400})}
  if(!name)return NextResponse.json({error:'اكتب اسم النوع.'},{status:400});
  if(!image)return NextResponse.json({error:'أضف صورة أساسية للنوع قبل الحفظ.'},{status:400});
  if(!Number.isInteger(sortOrder))return NextResponse.json({error:'قيمة الترتيب غير صحيحة.'},{status:400});
  let slug=makeSlug(name);for(let i=0;i<4;i++){try{const created=await prisma.category.create({data:{name,slug,image,sortOrder,active:true}});invalidateCatalog();return request.headers.get('x-requested-with')==='fetch'?NextResponse.json({ok:true,id:created.id}):NextResponse.redirect(new URL('/admin/categories',request.url),303)}catch(e){if(e?.code==='P2002'){slug=`${makeSlug(name)}-${Math.random().toString(36).slice(2,6)}`;continue}return NextResponse.json({error:'تعذر إضافة النوع. حاول مرة أخرى.'},{status:400})}}
  return NextResponse.json({error:'تعذر إنشاء معرف داخلي للنوع.'},{status:400});
}
