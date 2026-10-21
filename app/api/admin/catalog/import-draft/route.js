import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../lib/auth';
import { prisma } from '../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../lib/security';
import { invalidateCatalog } from '../../../../../lib/cacheInvalidation';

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

export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin())return NextResponse.json({error:'يرجى تسجيل الدخول كمدير.'},{status:401});
  let data;
  try{data=await request.json()}catch{return NextResponse.json({error:'بيانات غير صالحة.'},{status:400})}
  const sourceId=String(data?.sourceId||'');
  const displayName=String(data?.displayName||'').trim();
  const family=FAMILIES[String(data?.family||'')];
  const image=String(data?.image||'');
  const price=Number(data?.price);
  const closeup=String(data?.closeup||'');
  const slug='draft-'+sourceId;
  if(!/^atb-draft-[a-z0-9-]{3,94}$/.test(sourceId)||
    displayName.length<3||displayName.length>120||!family||
    !/^\/api\/media\/r2\/images\/[a-zA-Z0-9/_%.\-]+$/.test(image)||
    (closeup&&!/^\/api\/media\/r2\/images\/[a-zA-Z0-9/_%.\-]+$/.test(closeup))||
    !Number.isInteger(price)||price<5||price>3000||price%5!==0){
    return NextResponse.json({error:'المسودة أو سعرها أو رابط الصورة غير صالح.'},{status:400});
  }
  try{
    // Idempotency: re-running the same archive never modifies the existing
    // product or overwrites admin edits, prices or images.
    const already=await prisma.product.findUnique({where:{slug},select:{id:true}});
    if(already)return NextResponse.json({ok:true,created:false,id:already.id});

    let category=await prisma.category.findFirst({where:{name:family.name},select:{id:true}});
    if(!category){
      category=await prisma.category.upsert({
        where:{slug:family.slug},
        create:{slug:family.slug,name:family.name,image,active:false,sortOrder:999},
        update:{},
        select:{id:true}
      });
    }

    // Prices are user-selected placeholders. All bulk-imported items MUST stay
    // invisible until an admin approves category, material, sizes and pricing.
    const product=await prisma.product.create({
      data:{
        name:displayName,slug,categoryId:category.id,description:
          'مسودة كتالوج: صورة للمراجعة فقط. يجب تأكيد نوع الخامة والقياس والمخزون وسعر البيع قبل النشر.',
        image,gallery:closeup&&closeup!==image?[image,closeup]:[image],basePrice:price,compareAt:null,
        featured:false,bestseller:false,isNew:false,active:false
      },
      select:{id:true}
    });
    invalidateCatalog();
    return NextResponse.json({ok:true,created:true,id:product.id,price,category:family.name});
  }catch(error){
    if(error?.code==='P2002'){
      const already=await prisma.product.findUnique({where:{slug},select:{id:true}}).catch(()=>null);
      if(already)return NextResponse.json({ok:true,created:false,id:already.id});
    }
    console.error('Atabeh catalog draft import failed:',error?.code||error?.message||error);
    return NextResponse.json({error:'تعذر حفظ المسودة. حاول مرة أخرى.'},{status:500});
  }
}
