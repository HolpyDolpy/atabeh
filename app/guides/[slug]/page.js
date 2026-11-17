import Link from 'next/link';
import { notFound } from 'next/navigation';
import { guides, findGuide } from '../../../lib/carpetGuides';
import { absoluteUrl, jsonLd } from '../../../lib/seo';

export function generateStaticParams(){return guides.map(guide=>({slug:guide.slug}));}
// Let a fresh deployment resolve the canonical in-memory guide list instead
// of preserving a stale 404 for a previously generated guide slug.
export const dynamicParams = true;

export async function generateMetadata({params}){
  const {slug}=await params;
  const guide=findGuide(slug);
  if(!guide) return {robots:{index:false}};
  return {title:guide.title,description:guide.description,alternates:{canonical:`/guides/${slug}`}};
}

export default async function CarpetGuide({params}){
  const {slug}=await params;
  const guide=findGuide(slug);
  if(!guide) notFound();
  const url=absoluteUrl(`/guides/${slug}`);
  const breadcrumb={
    '@context':'https://schema.org','@type':'BreadcrumbList',
    itemListElement:[
      {'@type':'ListItem',position:1,name:'الرئيسية',item:absoluteUrl('/')},
      {'@type':'ListItem',position:2,name:'أدلة السجاد',item:absoluteUrl('/guides')},
      {'@type':'ListItem',position:3,name:guide.title,item:url}
    ]
  };
  return <main id="main-content" className="container" style={{maxWidth:880,padding:'clamp(30px,5vw,64px) 0'}}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumb)}}/>
    <nav aria-label="مسار الصفحة"><Link href="/">الرئيسية</Link> / <Link href="/guides">أدلة السجاد</Link></nav>
    <article>
      <p className="eyebrow">دليل منار عتبة للسجاد والموكيت</p>
      <h1 style={{lineHeight:1.5}}>{guide.title}</h1>
      <p style={{fontSize:17,lineHeight:2}}>{guide.intro}</p>
      {guide.sections.map(section=><section key={section.title} style={{margin:'30px 0'}}>
        <h2 style={{fontSize:24,color:'#8E1B14'}}>{section.title}</h2>
        {section.paragraphs.map((p,i)=><p key={i} style={{lineHeight:2}}>{p}</p>)}
      </section>)}
    </article>
    <aside style={{borderTop:'1px solid #e7dccb',paddingTop:22,marginTop:30}}>
      <h2 style={{fontSize:22}}>أدلة مرتبطة</h2>
      <ul>{guide.related.map(related=>{const item=findGuide(related);return <li key={related}><Link href={`/guides/${related}`}>{item.title}</Link></li>})}</ul>
      <p>للتعرّف على المنتجات والمقاسات الحالية: <Link href="/shop">تصفح كل السجاد</Link> أو <Link href="/contact">تواصل معنا</Link>.</p>
    </aside>
  </main>;
}
