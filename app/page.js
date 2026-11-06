import Link from 'next/link';
import { Suspense } from 'react';
import ProductCard from '../components/ProductCard';
import PageSkeleton from '../components/PageSkeleton';
import { Icon } from '../components/Icons';
import { getPublicHomeSettings, parseShowcaseCards, parseFeaturedProductIds } from '../lib/siteSettings';
import { isOnSale } from '../lib/sale';
import StoreImage from '../components/StoreImage';
import { getHomepageCatalog } from '../lib/catalogCache';
import HeroMedia from '../components/HeroMedia';
import HomeHeroHeader from '../components/HomeHeroHeader';
import HomeHeroContent from '../components/HomeHeroContent';

export const metadata = { alternates: { canonical: '/' } };

function optimizedHeroPoster(source) {
  const value = String(source || '');
  if (!value.startsWith('/api/media/')) return value;
  return `/cdn-cgi/image/width=1600,quality=75,format=auto,fit=scale-down${value}`;
}
export const revalidate=300;

function CategorySection({categories}){
  return <section id="collections" className="section section-v7 category-section-v7 atabeh-collections-v32"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">خطوتك الأولى</span><h2>اختَر النوع، واكتشف ما يعجبك.</h2><p className="section-copy">ابدأ من النوع الذي تفضّله، ثم شاهد جميع تصاميمه وألوانه ومقاساته.</p></div><Link className="text-link atabeh-text-hover-v33" href="/shop"><span className="atabeh-word-v33">عرض كل السجاد</span></Link></div>
    {categories.length?<div className={`category-mosaic-v28 category-mosaic-v28--${categories.length} atabeh-category-gallery-v32`}>{categories.slice(0,6).map((category,index)=><Link key={category.id} className="category-mosaic-card-v28 atabeh-category-item-v32" href={`/shop?category=${category.slug}`}><StoreImage src={category.image||'/images/rug-1.webp'} alt={`تشكيلة ${category.name}`} priority={index<2} fill sizes={index===0?'(max-width: 760px) 44vw, 32vw':'(max-width: 760px) 50vw, 25vw'} quality={60}/><div><span>تشكيلة {String(index+1).padStart(2,'0')}</span><strong>{category.name}</strong><em><span className="atabeh-word-v33">تصفّح المجموعة</span><b aria-hidden="true">←</b></em></div></Link>)}</div>:<div className="admin-template-box">نعمل على تجهيز مجموعاتنا. تواصل معنا لمساعدتك في الاختيار.</div>}
    <div className="atabeh-size-guide-v33">
      <div><strong>تبحث عن سجادة بمقاس محدّد؟</strong><p>استعرض كل السجاد واستخدم فلتر المقاسات للوصول لما يناسب مساحتك.</p></div>
      <Link href="/shop#shop-filters" className="atabeh-size-guide-link-v33 atabeh-text-hover-v33"><span className="atabeh-word-v33">ابحث حسب المقاس</span><span aria-hidden="true">←</span></Link>
    </div>
  </div></section>;
}

function FeaturedSection({featured}){
  if(!featured.length) return null;
  return <section className="section alt section-v7 home-best-v30 home-best-v31 atabeh-best-v32 atabeh-featured-v35"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">اختيارات منار العتبة</span><h2>سجادات اخترناها لك بعناية.</h2><p className="section-copy">تصاميم مميزة تستحق نظرة أقرب، مع صور واضحة وأسعار ومقاسات متاحة.</p></div><Link className="text-link atabeh-text-hover-v33" href="/shop"><span className="atabeh-word-v33">اكتشف كل السجاد</span></Link></div><div className="grid products products-v5 atabeh-products-grid-v30">{featured.slice(0,5).map((product,index)=><ProductCard key={product.id} product={product} priority={index<2}/>)}</div></div></section>;
}

function MostExpensiveSection({products}){
  if(!products.length) return null;
  return <section className="section section-v7 atabeh-expensive-v35"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">من الفئة الفاخرة</span><h2>سجادات فاخرة.</h2><p className="section-copy">من أعلى السجادات سعراً حسب سعر المتر المربع الحالي، دون تكرار مختارات منار العتبة أعلاه.</p></div><Link className="text-link atabeh-text-hover-v33" href="/shop"><span className="atabeh-word-v33">تصفّح التشكيلة</span></Link></div><div className="grid products products-v5 atabeh-products-grid-v30">{products.slice(0,4).map(product=><ProductCard key={product.id} product={product}/>)}</div></div></section>;
}

function NewSection({newItems}){
  if(!newItems.length) return null;
  return <section className="section alt section-v7 home-new-v30 atabeh-new-v32"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">وصل حديثاً</span><h2>آخر ما أضفناه للمتجر.</h2></div><Link className="text-link atabeh-text-hover-v33" href="/shop?filter=new"><span className="atabeh-word-v33">عرض الكل</span></Link></div><div className="grid products products-v5 atabeh-products-grid-v30">{newItems.slice(0,4).map(product=><ProductCard key={product.id} product={product}/>)}</div></div></section>;
}

function SaleSection({candidates}){
  const products=candidates.filter(isOnSale).slice(0,4);
  if(!products.length) return null;
  return <section className="section section-v7 home-sale-section home-sale-v30"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">فرص مختارة</span><h2>عروض تستحق النظرة</h2><p className="section-copy">سعر سابق واضح وسعر اليوم حسب المتر المربع.</p></div><Link className="text-link atabeh-text-hover-v33" href="/sale"><span className="atabeh-word-v33">كل العروض</span></Link></div><div className="grid products products-v5 atabeh-products-grid-v30">{products.map(product=><ProductCard key={product.id} product={product}/>)}</div></div></section>;
}

function ShowcaseCard({card,index}){
  const className=`home-showcase-card-v28 home-showcase-card-v28--${card.size} atabeh-showcase-card-v31`;
  if(card.link) return <Link href={card.link} className={className}><StoreImage src={card.image} alt={card.title} fill sizes={card.size==='large'?'(max-width: 620px) 86vw, 45vw':'(max-width: 620px) 64vw, 24vw'}/><div><span>{String(index+1).padStart(2,'0')}</span><strong>{card.title}</strong>{card.description&&<small>{card.description}</small>}</div></Link>;
  return <article className={className}><StoreImage src={card.image} alt={card.title} fill sizes={card.size==='large'?'(max-width: 620px) 86vw, 45vw':'(max-width: 620px) 64vw, 24vw'}/><div><span>{String(index+1).padStart(2,'0')}</span><strong>{card.title}</strong>{card.description&&<small>{card.description}</small>}</div></article>;
}

function WorkShowcase({home}){
  // Do not display externally configured unwanted-destination promotions.
  // Admin content is retained and can be edited separately.
  const berlinMention=value=>/berlin|برلين/i.test(String(value||''));
  const cards=parseShowcaseCards(home.showcaseCards).filter(card=>
    ![card.title,card.description,card.link].some(berlinMention)
  );
  if(!cards.length) return null;
  return <section className="section section-v7 home-showcase-section-v28"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">تفاصيل نفذناها</span><h2>{/berlin|برلين/i.test(home.showcaseTitle||'')?'من أعمالنا':(home.showcaseTitle||'من أعمالنا')}</h2><p className="section-copy">نماذج وصور نضيفها باستمرار من لوحة الإدارة.</p></div></div>
    <div className="atabeh-showcase-mosaic-v31">{cards.slice(0,6).map((card,index)=><ShowcaseCard key={`${card.title}-${index}`} card={card} index={index}/>)}</div>
  </div></section>;
}

function RoomStory({categories,photo}){
  const category=categories.find(item=>item.image && !/berlin|برلين/i.test(String(item.name||'')));
  const image=photo||category?.image;
  if(!image)return null;
  return <section className="atabeh-room-story-v31 atabeh-room-story-v32" aria-label="اختيار السجاد حسب تفاصيل المكان">
    <div className="container atabeh-room-grid-v31">
      <div className="atabeh-room-media-v31 atabeh-room-photo-v34"><StoreImage src={image} alt="غرفة مضيئة مع سجادة شرقية ملونة" fill priority={false} sizes="(max-width: 760px) 100vw, 50vw"/></div>
      <div className="atabeh-room-copy-v31"><span className="eyebrow">الجمال يبدأ من الأرض</span><h2>قطعة واحدة،<br/><em>وتتغيّر حكاية المكان.</em></h2><p>بين الألوان الهادئة والنقشات الجريئة، لكل مساحة طابعها الخاص. ابدأ باختيار المجموعة التي تشبه ذوقك، ثم اكتشف الصور والتفاصيل والمقاسات.</p><div className="atabeh-room-links-v31"><Link href="/shop" className="atabeh-text-hover-v33"><span className="atabeh-word-v33">تصفّح جميع السجاد</span><span aria-hidden="true">←</span></Link></div></div>
    </div>
  </section>;
}

function ExploreAllSection(){
  return <section className="atabeh-explore-all-v32" aria-label="تصفّح جميع السجاد">
    <div className="container atabeh-explore-all-inner-v32">
      <div><span className="eyebrow">كل التشكيلات في مكان واحد</span><h2>لم تجد سجادتك بعد؟ <em>كل المجموعة بانتظارك.</em></h2>
      <p>اكتشف جميع السجادات، صفِّ النتائج حسب النوع واللون والمقاس، واختر ما يناسب بيتك.</p></div>
      <Link href="/shop" className="atabeh-explore-all-link-v32">عرض جميع السجاد <span aria-hidden="true">←</span></Link>
    </div>
  </section>;
}

function EmptyCatalogHint({total}){
  if(total) return null;
  return <div className="container"><div className="admin-template-box">ستتوفر تشكيلتنا هنا قريباً. يسعدنا مساعدتك عبر صفحة التواصل.</div></div>;
}

function SectionSkeleton(){ return <section className="section"><PageSkeleton compact/></section>; }

async function CatalogSections({featuredIds,hasExplicitFeaturedSelection,roomPhoto}){
  const {categories,featured,newItems,saleCandidates,mostExpensive,total}=await getHomepageCatalog(featuredIds,hasExplicitFeaturedSelection);
  return <>
    <CategorySection categories={categories}/>
    <FeaturedSection featured={featured}/>
    <MostExpensiveSection products={mostExpensive}/>
    <RoomStory categories={categories} photo={roomPhoto}/>
    <NewSection newItems={newItems}/>
    <SaleSection candidates={saleCandidates}/>
    <EmptyCatalogHint total={total}/>
  </>;
}

export default async function Home(){
  const home=await getPublicHomeSettings();
  const featuredIds=parseFeaturedProductIds(home.featuredProductIds);
  const hasExplicitFeaturedSelection=String(home.featuredProductIds||'').trim().length>0;
  const heroPoster=optimizedHeroPoster(home.heroPoster);
  return <main id="main-content">
    {heroPoster&&<link rel="preload" as="image" href={heroPoster} fetchPriority="high"/>}
    <HomeHeroHeader/>
    <section className="hero-full-v27 atabeh-hero-original-v31" aria-label="Manar Al Atabeh Carpets" style={{backgroundImage:`url("${heroPoster}")`}}>
      <HeroMedia video={home.heroVideo} poster={heroPoster}/>
      <HomeHeroContent/>
    </section>

    <Suspense fallback={<SectionSkeleton/>}><CatalogSections featuredIds={featuredIds} hasExplicitFeaturedSelection={hasExplicitFeaturedSelection} roomPhoto={home.roomPhoto}/></Suspense>

    <WorkShowcase home={home}/>
    <ExploreAllSection/>
    <section className="section" aria-label="سجاد نابلس وفروع منار العتبة"><div className="container" style={{textAlign:'center',maxWidth:900}}>
      <p className="eyebrow">Manar Al Atabeh Carpets · نابلس</p>
      <h2>محلات سجاد وموكيت في نابلس — فرعان لخدمتكم</h2>
      <p>إذا كنت تبحث عن محل سجاد في نابلس أو ترغب بمقارنة السجاد والموكيت قبل زيارة المعرض، فإن منار العتبة للسجاد والموكيت متجر مستقل بفرعين: شارع يافا، عين الصبيان بجانب قاعة القلعة، وشارع غرناطة، وسط البلد عمارة الدبس. تصفّح الألوان والمقاسات والأسعار قبل الزيارة، واتصل بالفرع للسؤال عن التوفّر.</p>
      <Link className="btn btn-primary" href="/carpets-nablus">دليل محلات السجاد في نابلس</Link>
    </div></section>
    <section className="section section-v7 trust-section-v7"><div className="container trust-grid-v7"><div><Icon name="shield"/><span><b>تفاصيل واضحة</b><small>شاهد اللون والنقشة والنسيج.</small></span></div><div><Icon name="lock"/><span><b>على مقاسك</b><small>اختر من المقاسات المتاحة.</small></span></div><div><Icon name="cart"/><span><b>طلب سهل</b><small>اختيار سريع وخطوات واضحة.</small></span></div><div><Icon name="truck"/><span><b>نساعدك تختار</b><small>تواصل معنا عبر واتساب.</small></span></div></div></section>
  </main>;
}
