import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../lib/auth';
import { prisma } from '../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../lib/security';
import { invalidateCatalog } from '../../../../../lib/cacheInvalidation';
import { generateRoomPreview } from '../../../../../lib/roomPreview';

export const dynamic='force-dynamic';

const FAMILIES={
  'Cowhide / animal hide':{name:'جلد حيوانات',slug:'animal-hide'},
  'Woven / tribal rugs':{name:'سجاد منسوج',slug:'atb-woven-draft'},
  'Classical Persian-style':{name:'سجاد كلاسيكي',slug:'atb-classical-draft'},
  'Geometric / modern rugs':{name:'سجاد مودرن',slug:'atb-modern-draft'},
  'Round rugs':{name:'سجاد دائري',slug:'round-rugs'},
  'Wood-look flooring samples':{name:'أرضيات بمظهر خشبي',slug:'atb-woodlook-draft'},
  'Artificial hedge / wall grass':{name:'عشب صناعي',slug:'artificial-grass'},
  'Artificial grass':{name:'عشب صناعي',slug:'artificial-grass'}
};

const R2_IMAGE=/^\/api\/media\/r2\/images\/[a-zA-Z0-9/_%.\-]+$/;
const SIZE=/^\d{1,2}(?:\.\d{1,2})?x\d{1,2}(?:\.\d{1,2})?$/;

export async function POST(request){
  try{sameOriginOrThrow(request)}
  catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'يرجى تسجيل الدخول كمدير.'},{status:401});
  let data;
  try{data=await request.json()}catch{return NextResponse.json({error:'بيانات غير صالحة.'},{status:400})}

  const sourceId=String(data?.sourceId||'');
  const displayName=String(data?.displayName||'').trim();
  const family=FAMILIES[String(data?.family||'')];
  const image=String(data?.image||'');
  const detailImage=String(data?.detailImage||'');
  const color=String(data?.color||'').trim();
  const colorHex=String(data?.colorHex||'');
  const pattern=String(data?.pattern||'').trim();
  const suggestedSizes=data?.sizeOptions;
  const description=String(data?.description||'').trim();
  const imageKind=String(data?.sourceType||'');
  const price=Number(data?.price);
  const slug='draft-'+sourceId;

  if(!/^atb-draft-[a-z0-9-]{3,94}$/.test(sourceId)||
    displayName.length<3||displayName.length>120||!family||
    !R2_IMAGE.test(image)||(detailImage&&!R2_IMAGE.test(detailImage))||
    !Number.isInteger(price)||price<5||price>3000||price%5!==0||
    (color&&(color.length>60||!/^(#[a-fA-F0-9]{6})$/.test(colorHex)))||
    pattern.length>100||description.length>1200||
    (suggestedSizes!==undefined&&(!Array.isArray(suggestedSizes)||
      suggestedSizes.length>5||suggestedSizes.some(s=>typeof s!=='string'||!SIZE.test(s))))){
    return NextResponse.json({error:'تأكد من الصور والألوان والمقاسات والأسعار المقترحة.'},{status:400});
  }

  // All product measurements are explicitly unverified and have zero stock.
  // The product AND every variant remain inactive, whatever the input says.
  const sizes=[...new Set(Array.isArray(suggestedSizes)?suggestedSizes:[])];
  const buildVariants=(main)=>sizes.map((size,index)=>({
    sku:`IMP-${sourceId.slice(10)}-${index+1}`.slice(0,120),
    size,color:color||null,colorHex:color?colorHex:null,
    pattern:pattern||null,image:main,price,stock:0,active:false
  }));
  const makeGallery=(main)=>{
    const gallery=[main];
    if(detailImage){
      gallery.push(detailImage);
      if(color)gallery.push('__ATB_DETAIL__'+JSON.stringify({color,pattern,image:detailImage}));
    }
    return gallery;
  };
  const disclaimer='مسودة مخفية للمراجعة. المقاسات المدخلة اقتراحات غير مقاسة وليست متوفرة للبيع حتى تأكيد المخزون والخامة والسعر.';
  const productDescription=[
    description||'صورة منتج حقيقية من أرشيف عتبة. الاسم والتصنيف واللون مقترحات قابلة للتعديل.',
    imageKind==='detail-only-photo'?'الصورة الأصلية تعرض تفصيلاً من السجادة، ولا تُظهر القطعة كاملة.':'',
    disclaimer
  ].filter(Boolean).join(' ');

  try{
    const existing=await prisma.product.findUnique({
      where:{slug},select:{id:true,name:true,image:true,description:true,gallery:true,active:true,_count:{select:{variants:true}}}
    });
    if(existing){
      // Legacy one-image drafts can be enriched once. Never overwrite edits or
      // replace the product's existing main image, name or price.
      const oldDraft=!existing.active&&existing._count.variants===0&&
        existing.gallery?.length<=1&&existing.description.startsWith('مسودة كتالوج:');
      if(!oldDraft)return NextResponse.json({ok:true,created:false,upgraded:false,id:existing.id});
      const upgraded=await prisma.product.update({
        where:{id:existing.id},
        data:{gallery:makeGallery(existing.image),description:productDescription,
          variants:{create:buildVariants(existing.image)}},
        select:{id:true,gallery:true}
      });
      const roomPreview=await generateRoomPreview({request,productId:upgraded.id,source:existing.image,gallery:upgraded.gallery});
      if(roomPreview.image)await prisma.product.update({where:{id:upgraded.id},data:{gallery:roomPreview.gallery}});
      invalidateCatalog();
      return NextResponse.json({ok:true,created:false,upgraded:true,id:upgraded.id,variantCount:sizes.length});
    }
    let category=await prisma.category.findFirst({where:{name:family.name},select:{id:true}});
    if(!category){
      category=await prisma.category.upsert({
        where:{slug:family.slug},
        create:{slug:family.slug,name:family.name,image,active:false,sortOrder:999},
        update:{},select:{id:true}
      });
    }
    const created=await prisma.product.create({
      data:{
        name:displayName,slug,categoryId:category.id,description:productDescription,
        image,gallery:makeGallery(image),basePrice:price,compareAt:null,
        featured:false,bestseller:false,isNew:false,active:false,
        variants:{create:buildVariants(image)}
      },
      select:{id:true,gallery:true}
    });
    const roomPreview=await generateRoomPreview({request,productId:created.id,source:image,gallery:created.gallery});
    if(roomPreview.image)await prisma.product.update({where:{id:created.id},data:{gallery:roomPreview.gallery}});
    invalidateCatalog();
    return NextResponse.json({ok:true,created:true,id:created.id,
      variantCount:sizes.length,price,category:family.name,active:false});
  }catch(error){
    if(error?.code==='P2002'){
      const existing=await prisma.product.findUnique({where:{slug},select:{id:true}}).catch(()=>null);
      if(existing)return NextResponse.json({ok:true,created:false,upgraded:false,id:existing.id});
    }
    console.error('Atabeh rich catalog import failed:',error?.code||error?.message||error);
    return NextResponse.json({error:'تعذر حفظ المنتج المخفي. حاول مرة أخرى.'},{status:500});
  }
}
