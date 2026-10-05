import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../../lib/auth';
import { prisma } from '../../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../../lib/security';
import { cleanImageValue } from '../../../../../../lib/imageInput';

export async function POST(request,{params}){
  try{sameOriginOrThrow(request);}catch{return NextResponse.json({error:'Forbidden'},{status:403})}
  if(!await requireAdmin()) return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await params; const f=await request.formData();
  let image; try{image=cleanImageValue(f.get('image'))}catch{return NextResponse.json({error:'Invalid or too-large image'},{status:400})}
  const gallery=String(f.get('gallery')||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,20);
  const data={
    name:String(f.get('name')||'').trim().slice(0,120),description:String(f.get('description')||'').trim().slice(0,5000),categoryId:String(f.get('categoryId')||''),
    basePrice:Number(f.get('basePrice')||0),compareAt:f.get('compareAt')?Number(f.get('compareAt')):null,image,gallery,
    featured:f.get('featured')==='true',bestseller:f.get('bestseller')==='true',isNew:f.get('isNew')==='true',active:f.get('active')==='true'
  };
  if(!data.name||!data.categoryId||!Number.isFinite(data.basePrice)||data.basePrice<0||!data.image) return NextResponse.json({error:'أكمل اسم المنتج والنوع والسعر والصورة الأساسية.'},{status:400});
  try{await prisma.product.update({where:{id},data});return NextResponse.redirect(new URL(`/admin/products/${id}`,request.url),303)}catch{return NextResponse.json({error:'Could not update product'},{status:400})}
}
