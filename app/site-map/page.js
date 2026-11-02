import Link from 'next/link';
import { guides } from '../../lib/carpetGuides';
import { prisma } from '../../lib/db';

export const metadata={
  title:'خريطة الموقع',
  description:'Manar Al Atabeh Carpets — دليل صفحات منار العتبة للسجاد والموكيت: التسوق، العروض، أدلة السجاد، معلومات الشحن والتواصل.',
  alternates:{canonical:'/site-map'}
};
export const revalidate=600;

const sections=[
  {title:'التسوق',items:[['الرئيسية','/'],['كل السجاد والموكيت','/shop'],['العروض','/sale']]},
  {title:'أدلة السجاد',items:[['جميع الأدلة','/guides'],...guides.map(g=>[g.title,`/guides/${g.slug}`])]},
  {title:'عن المتجر',items:[['منار العتبة للسجاد والموكيت','/about'],['معلومات المتجر','/business-info'],['فرع شارع يافا','/locations/yafa'],['فرع شارع غرناطة','/locations/granada'],['سجاد نابلس','/carpets-nablus'],['تواصل معنا','/contact']]},
  {title:'خدمة العملاء',items:[['الشحن والتوصيل','/shipping'],['التبديل والإرجاع','/returns'],['سياسة الخصوصية','/privacy']]}
];
export default async function HtmlSiteMap(){
  let categories=[];
  try{categories=await prisma.category.findMany({where:{active:true},select:{slug:true,name:true},orderBy:{sortOrder:'asc'},take:60});}catch{}
  return <main className="container" id="main-content" style={{padding:'clamp(32px,5vw,70px) 0'}}>
    <h1>خريطة الموقع</h1>
    <p>روابط مباشرة لأهم أقسام متجر منار العتبة للسجاد والموكيت في نابلس.</p>
    <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:25}}>
      {sections.map(section=><section key={section.title}>
        <h2 style={{fontSize:22}}>{section.title}</h2>
        <ul>{section.items.map(([name,url])=><li key={url}><Link href={url}>{name}</Link></li>)}</ul>
      </section>)}
      {categories.length>0&&<section>
        <h2 style={{fontSize:22}}>أنواع السجاد المتاحة</h2>
        <ul>{categories.map(c=><li key={c.slug}><Link href={`/shop?category=${encodeURIComponent(c.slug)}`}>{c.name}</Link></li>)}</ul>
      </section>}
    </div>
  </main>;
}
