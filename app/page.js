import Link from 'next/link';
import { Suspense } from 'react';
import HeroMedia from '../components/HeroMedia';
import HomeHeroContent from '../components/HomeHeroContent';
import HomeHeroHeader from '../components/HomeHeroHeader';
import { Icon } from '../components/Icons';
import PageSkeleton from '../components/PageSkeleton';
import ProductCard from '../components/ProductCard';
import StoreImage from '../components/StoreImage';
import CarouselRail from '../components/CarouselRail';
import { getHomepageCatalog } from '../lib/catalogCache';
import { STORE_BRANCHES } from '../lib/businessIdentity';
import { getPublicHomeSettings, parseFeaturedProductIds } from '../lib/siteSettings';

export const metadata={alternates:{canonical:'/'}};
export const revalidate=300;

function optimizedHeroPoster(source){
  const value=String(source||'');
  if(!value.startsWith('/api/media/'))return value;
  return `/cdn-cgi/image/width=1600,quality=75,format=auto,fit=scale-down${value}`;
}

function CategorySection({categories}){
  if(!categories.length)return null;
  return <section id="collections" className="section clean-home-section"><div className="container">
    <div className="clean-section-head"><div><span className="eyebrow">تصفّح حسب أسلوب البيت</span><h2>اختر المجموعة التي تناسبك</h2></div><Link href="/shop">عرض كل السجاد ←</Link></div>
    <CarouselRail label="مجموعات السجاد" kind="categories">{categories.slice(0,8).map((category,index)=><Link key={category.id} className="clean-category-card" href={`/shop?category=${encodeURIComponent(category.slug)}`}><StoreImage src={category.image||'/images/rug-1.webp'} alt={category.name} priority={index<2} fill sizes="(max-width: 720px) 72vw, 20vw" quality={65}/><span>{category.name}</span></Link>)}</CarouselRail>
  </div></section>;
}

function ProductSection({eyebrow,title,products,href}){
  if(!products.length)return null;
  return <section className="section clean-home-section clean-product-section"><div className="container">
    <div className="clean-section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div><Link href={href}>عرض الكل ←</Link></div>
    <CarouselRail label={title}>{products.slice(0,8).map((product,index)=><div className="clean-product-slide" key={product.id}><ProductCard product={product} priority={index<2}/></div>)}</CarouselRail>
  </div></section>;
}

function EditorialPromo(){
  return <section className="clean-editorial-section"><div className="container clean-editorial-grid"><div className="clean-editorial-copy"><span className="eyebrow">تفاصيل تصنع الفرق</span><h2>سجاد يغيّر إحساس المكان من أول خطوة.</h2><p>نختار تشكيلتنا لتكون سهلة المقارنة: صورة واضحة، مقاسات حقيقية، وسعر يظهر قبل أن تتعب في الزيارة.</p><div className="clean-editorial-actions"><Link className="btn btn-primary" href="/shop?filter=best">الأكثر طلباً</Link><Link href="/contact">تحدث مع المعرض ←</Link></div></div><div className="clean-editorial-image"><StoreImage src="/images/rug-2.webp" alt="سجادة من تشكيلة منار العتبة في غرفة دافئة" fill sizes="(max-width: 820px) 100vw, 50vw" quality={72}/><span>مختارات من منار العتبة</span></div></div></section>;
}

function Locations(){
  return <section className="section clean-locations"><div className="container clean-location-grid"><div className="clean-location-intro"><span className="eyebrow">زورونا في نابلس</span><h2>شاهد السجاد عن قرب</h2><p>منار العتبة من محلات سجاد وموكيت في نابلس. تصفّح المنتجات أولاً، ثم تواصل مع الفرع الأقرب للتأكد من التوفر قبل الزيارة.</p><div className="clean-location-links"><Link className="btn btn-primary" href="/contact">العناوين والتواصل</Link><Link href="/carpets-nablus">دليل سجاد نابلس ←</Link></div></div>{STORE_BRANCHES.map(branch=><article key={branch.id}><h3>{branch.name}</h3><p>{branch.address}</p><a href={`tel:${branch.telephone}`} dir="ltr">{branch.phoneDisplay}</a><Link href={branch.pagePath}>تفاصيل الفرع ←</Link></article>)}</div></section>;
}

function TrustStrip(){
  const items=[['shield','تفاصيل واضحة','صور، مقاسات وأسعار مباشرة.'],['cart','طلب بسيط','سلة وخطوات قصيرة وواضحة.'],['truck','مساعدة محلية','تواصل سريع مع فرعَي نابلس.']];
  return <section className="clean-trust"><div className="container">{items.map(([icon,title,copy])=><div key={title}><Icon name={icon}/><span><b>{title}</b><small>{copy}</small></span></div>)}</div></section>;
}

async function CatalogSections({featuredIds,hasExplicitFeaturedSelection}){
  const {categories,featured,newItems}=await getHomepageCatalog(featuredIds,hasExplicitFeaturedSelection);
  return <>
    <CategorySection categories={categories}/>
    <ProductSection eyebrow="مختاراتنا" title="سجاد اخترناه لك" products={featured} href="/shop"/>
    <ProductSection eyebrow="وصل حديثاً" title="جديد المتجر" products={newItems} href="/shop?filter=new"/>
  </>;
}

export default async function Home(){
  const home=await getPublicHomeSettings();
  const featuredIds=parseFeaturedProductIds(home.featuredProductIds);
  const hasExplicitFeaturedSelection=String(home.featuredProductIds||'').trim().length>0;
  const heroPoster=optimizedHeroPoster(home.heroPoster);
  return <main id="main-content" className="clean-home">
    {heroPoster&&<link rel="preload" as="image" href={heroPoster} fetchPriority="high"/>}
    <HomeHeroHeader/>
    <section className="hero-full-v27 clean-home-hero" aria-label="منار العتبة للسجاد والموكيت" style={{backgroundImage:`url("${heroPoster}")`}}><HeroMedia video={home.heroVideo} poster={heroPoster}/><HomeHeroContent/></section>
    <Suspense fallback={<section className="section"><PageSkeleton compact/></section>}><CatalogSections featuredIds={featuredIds} hasExplicitFeaturedSelection={hasExplicitFeaturedSelection}/></Suspense>
    <EditorialPromo/>
    <Locations/>
    <TrustStrip/>
  </main>;
}
