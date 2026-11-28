import Link from 'next/link';
import { Suspense } from 'react';
import HeroMedia from '../components/HeroMedia';
import HomeHeroContent from '../components/HomeHeroContent';
import HomeHeroHeader from '../components/HomeHeroHeader';
import PageSkeleton from '../components/PageSkeleton';
import ProductCard from '../components/ProductCard';
import StoreImage from '../components/StoreImage';
import CarouselRail from '../components/CarouselRail';
import MotionReveal from '../components/MotionReveal';
import QuickShopRail from '../components/QuickShopRail';
import { getHomepageCatalog } from '../lib/catalogCache';
import { getPublicHomeSettings, parseFeaturedProductIds } from '../lib/siteSettings';

export const metadata={alternates:{canonical:'/',languages:{ar:'/',en:'/en'}}};
export const revalidate=300;

function optimizedHeroPoster(source){
  const value=String(source||'');
  if(!value.startsWith('/api/media/'))return value;
  return `/cdn-cgi/image/width=1600,quality=75,format=auto,fit=scale-down${value}`;
}

function CategorySection({categories}){
  if(!categories.length)return null;
  return <section id="collections" className="section clean-home-section"><div className="container">
    <div className="clean-section-head"><div><span className="eyebrow">تصفّح حسب أسلوب البيت</span><h2>اختر المجموعة التي تناسبك</h2></div><Link prefetch={false} href="/shop">عرض كل السجاد ←</Link></div>
    <CarouselRail label="مجموعات السجاد" kind="categories">{categories.slice(0,8).map(category=><Link prefetch={false} key={category.id} className="clean-category-card" href={`/shop?category=${encodeURIComponent(category.slug)}`}><StoreImage src={category.image||'/images/room-living.webp'} alt="" fill sizes="(max-width: 720px) 72vw, 20vw" quality={65}/><span>{category.name}</span></Link>)}</CarouselRail>
  </div></section>;
}

function ProductSection({eyebrow,title,products,href}){
  if(!products.length)return null;
  return <MotionReveal className="home-motion-section"><section className="section clean-home-section clean-product-section"><div className="container">
    <div className="clean-section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div><Link prefetch={false} href={href}>عرض الكل ←</Link></div>
    <CarouselRail label={title}>{products.slice(0,8).map(product=><div className="clean-product-slide" key={product.id}><ProductCard product={product}/></div>)}</CarouselRail>
  </div></section></MotionReveal>;
}

function HomeCategoryStrip({categories}){
  if(!categories.length)return null;
  return <nav id="home-category-strip" className="home-category-strip" aria-label="أنواع السجاد">
    <div className="container home-category-strip-inner">
      <span className="home-category-strip-lead">تسوّق حسب النوع</span>
      <Link prefetch={false} className="home-category-chip is-active" href="/shop">جميع الأنواع</Link>
      {categories.slice(0,8).map(category=><Link prefetch={false} className="home-category-chip" key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}
    </div>
  </nav>;
}

function EditorialPromo(){
  return <MotionReveal className="home-motion-section"><section className="clean-editorial-section"><div className="container clean-editorial-grid"><div className="clean-editorial-copy"><span className="eyebrow">تفاصيل تصنع الفرق</span><h2>سجاد يغيّر إحساس المكان من أول خطوة.</h2><p>نختار تشكيلتنا لتكون سهلة المقارنة: صورة واضحة، مقاسات حقيقية، وسعر يظهر قبل أن تتعب في الزيارة.</p><div className="clean-editorial-actions"><Link prefetch={false} className="btn btn-primary" href="/shop?filter=best">الأكثر طلباً</Link><Link prefetch={false} href="/guides/rug-sizes">دليل المقاسات ←</Link></div></div><div className="clean-editorial-image"><StoreImage src="/images/room-rug-preview.webp" alt="سجادة من تشكيلة منار العتبة في غرفة دافئة" fill sizes="(max-width: 820px) 100vw, 50vw" quality={72}/><span>مختارات من منار العتبة</span></div></div></section></MotionReveal>;
}

async function CatalogSections({featuredIds,hasExplicitFeaturedSelection}){
  const {categories,featured,saleCandidates}=await getHomepageCatalog(featuredIds,hasExplicitFeaturedSelection);
  return <>
    <HomeCategoryStrip categories={categories}/>
    <QuickShopRail products={saleCandidates}/>
    <CategorySection categories={categories}/>
    <ProductSection eyebrow="مختاراتنا" title="سجاد اخترناه لك" products={featured} href="/shop"/>
  </>;
}

export default async function Home(){
  const home=await getPublicHomeSettings();
  const featuredIds=parseFeaturedProductIds(home.featuredProductIds);
  const hasExplicitFeaturedSelection=String(home.featuredProductIds||'').trim().length>0;
  const heroPoster=optimizedHeroPoster(home.heroPoster||'/videos/hero-carpet-topdown.jpg');
  // Keep the merchant setting as the source of truth, while shipping the
  // latest supplied clip as a safe fallback for a blank new installation.
  const heroVideo=home.heroVideo||'/videos/hero-carpet-topdown.mp4';
  return <main id="main-content" className="clean-home">
    {heroPoster&&<link rel="preload" as="image" href={heroPoster} fetchPriority="high"/>}
    <HomeHeroHeader/>
    <section className="hero-full-v27 clean-home-hero" aria-label="منار العتبة للسجاد والموكيت"><HeroMedia video={heroVideo} poster={heroPoster}/><HomeHeroContent/></section>
    <Suspense fallback={<section className="section"><PageSkeleton compact/></section>}><CatalogSections featuredIds={featuredIds} hasExplicitFeaturedSelection={hasExplicitFeaturedSelection}/></Suspense>
    <EditorialPromo/>
  </main>;
}
