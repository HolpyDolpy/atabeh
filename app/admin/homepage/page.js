import { requireAdmin } from '../../../lib/auth';
import { redirect } from 'next/navigation';
import { getHomeSettings } from '../../../lib/siteSettings';
import HomepageSettingsForms from '../../../components/HomepageSettingsForms';
import { prisma } from '../../../lib/db';
import { publicMediaUrl } from '../../../lib/publicMedia';

export default async function HomepageAdmin(){
  if(!await requireAdmin()) redirect('/login');
  const [settings,rows]=await Promise.all([
    getHomeSettings(),
    prisma.product.findMany({
      where:{active:true},
      select:{id:true,name:true,basePrice:true,compareAt:true,image:true,updatedAt:true,category:{select:{name:true}}},
      orderBy:[{basePrice:'desc'},{name:'asc'}],
      take:1000
    })
  ]);
  const products=rows.map(product=>({
    id:product.id,name:product.name,basePrice:Number(product.basePrice),
    compareAt:product.compareAt==null?null:Number(product.compareAt),
    categoryName:product.category?.name||'',
    image:publicMediaUrl(product.image,'product',product.id,product.updatedAt)
  }));
  return <><div className="admin-topbar"><div><h1>الصفحة الرئيسية</h1><p className="small">تحكم بصورة قسم الغرفة، والفيديو، والسجادات المميزة، وبقية أقسام الصفحة من هنا بدون تعديل الكود.</p></div></div><HomepageSettingsForms settings={settings} products={products}/></>;
}
