import Link from 'next/link';
import { Suspense } from 'react';
import HeroMedia from '../components/HeroMedia';
import HomeHeroContent from '../components/HomeHeroContent';
import HomeHeroHeader from '../components/HomeHeroHeader';
import PageSkeleton from '../components/PageSkeleton';
import ProductCard from '../components/ProductCard';
import StoreImage from '../components/StoreImage';
import CarouselRail from '../components/CarouselRail';
import { getHomepageCatalog } from '../lib/catalogCache';
import { getPublicHomeSettings, parseFeaturedProductIds } from '../lib/siteSettings';
import { STORE_BRANCHES } from '../lib/businessIdentity';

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
    <CarouselRail label="مجموعات السجاد" kind="categories">{categories.slice(0,12).map((category,index)=><Link key={category.id} className="clean-category-card" href={`/shop?category=${encodeURIComponent(category.slug)}`}><StoreImage src={category.image||'/images/rug-1.webp'} alt={category.name} priority={index<2} fill sizes="(max-width: 720px) 72vw, 20vw" quality={65}/><span>{category.name}</span></Link>)}</CarouselRail>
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
  return <section className="clean-editorial-section"><div className="container clean-editorial-grid"><div className="clean-editorial-copy"><span className="eyebrow">تفاصيل تصنع الفرق</span><h2>سجاد يغيّر إحساس المكان من أول خطوة.</h2><p>نختار تشكيلتنا لتكون سهلة المقارنة: صورة واضحة، مقاسات حقيقية، وسعر يظهر قبل أن تتعب في الزيارة.</p><div className="clean-editorial-actions"><Link className="btn btn-primary" href="/shop?filter=best">الأكثر طلباً</Link><Link href="/guides/rug-sizes">دليل المقاسات ←</Link></div></div><div className="clean-editorial-image"><StoreImage src="/images/rug-2.webp" alt="سجادة من تشكيلة منار العتبة في غرفة دافئة" fill sizes="(max-width: 820px) 100vw, 50vw" quality={72}/><span>مختارات من منار العتبة</span></div></div></section>;
}

async function CatalogSections({featuredIds,hasExplicitFeaturedSelection}){
  const {categories,featured,newItems}=await getHomepageCatalog(featuredIds,hasExplicitFeaturedSelection);
  return <>
    <TrustStrip />
    <CategorySection categories={categories}/>
    <ProductSection eyebrow="مختاراتنا" title="سجاد اخترناه لك" products={featured} href="/shop"/>
    <HomeChoices />
    <ProductSection eyebrow="وصل حديثاً" title="تشكيلة جديدة للبيت" products={newItems} href="/shop?filter=new"/>
    <RoomPreviewCallout />
    <BranchesSection />
  </>;
}

function TrustStrip(){
  return <section className="home-trust-strip" aria-label="لماذا تتسوق من منار العتبة"><div className="container home-trust-grid">
    <div><strong>صور ومقاسات واضحة</strong><span>اعرف ما يناسب غرفتك قبل الزيارة.</span></div>
    <div><strong>اختيار من نابلس</strong><span>تشكيلة منتقاة للبيوت الفلسطينية.</span></div>
    <div><strong>تواصل مباشر</strong><span>تأكد من التوفر والتوصيل عبر واتساب.</span></div>
  </div></section>;
}

function HomeChoices(){
  const choices=[
    {eyebrow:'حسب المقاس',title:'مقاس يناسب المكان',copy:'ابدأ من المقاسات الأكثر استخداماً ثم اختر ما يلائم غرفتك.',href:'/shop?size=160%C3%97230',image:'/images/rug-beige.webp'},
    {eyebrow:'حسب الغرفة',title:'لغرفة المعيشة',copy:'سجاد يترك مساحة للجلوس ويجمع تفاصيل البيت بهدوء.',href:'/shop?room=living',image:'/images/room-living.webp'},
    {eyebrow:'للمقارنة',title:'قارن قبل أن تختار',copy:'افتح المنتج، اختر المقاس، وشاهد السعر النهائي قبل الطلب.',href:'/shop',image:'/images/rug-blue.webp'}
  ];
  return <section className="section home-choices-section"><div className="container"><div className="clean-section-head"><div><span className="eyebrow">اختيار أسهل</span><h2>ابدأ بالطريقة الأقرب لك</h2></div></div><div className="home-choice-grid">{choices.map(choice=><Link className="home-choice-card" key={choice.title} href={choice.href}><StoreImage src={choice.image} alt="" fill sizes="(max-width: 720px) 92vw, 30vw" quality={67}/><span className="home-choice-scrim"/><span className="home-choice-copy"><small>{choice.eyebrow}</small><strong>{choice.title}</strong><span>{choice.copy}</span><b>استكشف ←</b></span></Link>)}</div></div></section>;
}

function RoomPreviewCallout(){
  return <section className="section room-preview-callout"><div className="container room-preview-grid"><div className="room-preview-copy"><span className="eyebrow">جرّب قبل الطلب</span><h2>شاهد السجادة في غرفة تشبه بيتك.</h2><p>داخل كل منتج يمكنك اختيار المقاس، معايرة أبعاد الغرفة، وتحريك السجادة لتأخذ فكرة أقرب عن النتيجة.</p><Link className="btn btn-primary" href="/shop?filter=best">اختَر سجادة وجرّبها</Link></div><div className="room-preview-image"><StoreImage src="/images/room-rug-preview.webp" alt="سجادة في غرفة معيشة دافئة" fill sizes="(max-width: 820px) 100vw, 52vw" quality={74}/><span>معاينة هادئة قبل القرار</span></div></div></section>;
}

function BranchesSection(){
  return <section className="section branches-section"><div className="container"><div className="clean-section-head"><div><span className="eyebrow">لمن يفضّل الزيارة</span><h2>المعرضان في نابلس</h2></div><Link href="/contact">بيانات التواصل ←</Link></div><div className="branch-card-grid">{STORE_BRANCHES.map(branch=><article className="branch-card" key={branch.id}><div><span>{branch.name}</span><h3>{branch.streetAddress}</h3><p>اتصل قبل الزيارة للتأكد من التوفر والمواعيد.</p></div><a href={branch.mapsUrl} target="_blank" rel="noopener noreferrer">افتح الخريطة <span aria-hidden="true">↗</span></a></article>)}</div></div></section>;
}

export default async function Home(){
  const home=await getPublicHomeSettings();
  const featuredIds=parseFeaturedProductIds(home.featuredProductIds);
  const hasExplicitFeaturedSelection=String(home.featuredProductIds||'').trim().length>0;
  const legacyBundledHero=home.heroPoster==='/videos/hero-a.webp' || home.heroPoster==='/videos/hero-a.jpg';
  const heroPoster=optimizedHeroPoster(legacyBundledHero?'/images/room-living.webp':home.heroPoster);
  const heroVideo=legacyBundledHero && (home.heroVideo==='/videos/hero-loop.mp4' || !home.heroVideo) ? '' : home.heroVideo;
  return <main id="main-content" className="clean-home">
    {heroPoster&&<link rel="preload" as="image" href={heroPoster} fetchPriority="high"/>}
    <HomeHeroHeader/>
    <section className="hero-full-v27 clean-home-hero" aria-label="منار العتبة للسجاد والموكيت" style={{backgroundImage:`url("${heroPoster}")`}}><HeroMedia video={heroVideo} poster={heroPoster}/><HomeHeroContent/></section>
    <Suspense fallback={<section className="section"><PageSkeleton compact/></section>}><CatalogSections featuredIds={featuredIds} hasExplicitFeaturedSelection={hasExplicitFeaturedSelection}/></Suspense>
    <EditorialPromo/>
  </main>;
}
