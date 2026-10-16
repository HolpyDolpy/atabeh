import Link from 'next/link';
import { Suspense } from 'react';
import { prisma } from '../lib/db';
import ProductCard from '../components/ProductCard';
import PageSkeleton from '../components/PageSkeleton';
import { Icon } from '../components/Icons';
import { getHomeSettings, parseShowcaseCards } from '../lib/siteSettings';
import { isOnSale } from '../lib/sale';
import CarouselRail from '../components/CarouselRail';
import StoreImage from '../components/StoreImage';

export const metadata = { alternates: { canonical: '/' } };

async function CategorySection(){
  const categories=await prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],take:5});
  return <section id="collections" className="section section-v7 category-section-v7"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">اكتشف المجموعة</span><h2>ابدأ من النوع الذي يناسب بيتك</h2><p className="section-copy">سجاد يناسب ذوقك، من أول نظرة.</p></div><Link className="text-link" href="/shop">عرض كل السجاد</Link></div>
    {categories.length?<div className={`category-mosaic-v28 category-mosaic-v28--${categories.length}`}>{categories.map((category,index)=><Link key={category.id} className={`category-mosaic-card-v28 ${index===0?'category-mosaic-card-v28--featured':''}`} href={`/shop?category=${category.slug}`}><StoreImage src={category.image||'/images/rug-1.png'} alt={`تشكيلة ${category.name}`} fill priority={index===0} sizes={index===0?'(max-width: 760px) 100vw, 50vw':'(max-width: 760px) 50vw, 25vw'}/><div><span>{index===0?'المجموعة المختارة':'تصفح المجموعة'}</span><strong>{category.name}</strong><em>اكتشف الآن <b aria-hidden="true">←</b></em></div></Link>)}</div>:<div className="admin-template-box">نعمل على تجهيز مجموعاتنا. تواصل معنا لمساعدتك في الاختيار.</div>}
  </div></section>;
}

async function BestSection(){
  const best=await prisma.product.findMany({where:{active:true,bestseller:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:8});
  if(!best.length) return null;
  return <section className="section alt section-v7"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">الأكثر طلباً</span><h2>الأقرب إلى ذوقكم</h2></div><Link className="text-link" href="/shop?filter=best">عرض الكل</Link></div><CarouselRail label="الأكثر طلباً">{best.map(product=><ProductCard key={product.id} product={product}/>)}</CarouselRail></div></section>;
}

async function NewSection(){
  const newItems=await prisma.product.findMany({where:{active:true,isNew:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:4});
  if(!newItems.length) return null;
  return <section className="section alt section-v7"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">وصل حديثاً</span><h2>جديد المتجر</h2></div><Link className="text-link" href="/shop?filter=new">عرض الكل</Link></div><CarouselRail label="جديد المتجر">{newItems.map(product=><ProductCard key={product.id} product={product}/>)}</CarouselRail></div></section>;
}

async function SaleSection(){
  const candidates=await prisma.product.findMany({where:{active:true,compareAt:{not:null}},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{updatedAt:'desc'},take:32});
  const products=candidates.filter(isOnSale).slice(0,4);
  if(!products.length) return null;
  return <section className="section section-v7 home-sale-section"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">فرص مختارة</span><h2>عروض تستحق النظرة</h2><p className="section-copy">سعر سابق واضح وسعر اليوم حسب المتر المربع.</p></div><Link className="text-link" href="/sale">كل العروض</Link></div><CarouselRail label="العروض">{products.map(product=><ProductCard key={product.id} product={product}/>)}</CarouselRail></div></section>;
}

async function MixedDiscoverySection(){
  const items=await prisma.product.findMany({
    where:{active:true,variants:{some:{active:true,stock:{gt:0}}}},
    include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},
    orderBy:{updatedAt:'desc'},take:60
  });
  if(!items.length) return null;
  const day=Math.floor(Date.now()/86400000);
  const hash=value=>{const text=String(value);let result=(day+1)*2654435761;for(let i=0;i<text.length;i++) result=Math.imul(result^text.charCodeAt(i),16777619);return result>>>0};
  const shuffled=[...items].sort((a,b)=>hash(a.id)-hash(b.id));
  const chosen=[];const seenCategories=new Set();
  for(const product of shuffled){if(!seenCategories.has(product.categoryId)){chosen.push(product);seenCategories.add(product.categoryId)}if(chosen.length>=4) break}
  for(const product of shuffled){if(chosen.length>=10) break;if(!chosen.some(item=>item.id===product.id)) chosen.push(product)}
  return <section className="section section-v7 mixed-discovery-v28"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">اختيارات متجددة</span><h2>تشكيلة مختلفة كل يوم</h2><p className="section-copy">منتجات متنوعة من الأقسام المتوفرة، تتغير تلقائياً لتعرض المزيد من الخيارات.</p></div><Link className="text-link" href="/shop">تصفح كل المنتجات</Link></div>
    <CarouselRail label="اكتشف منتجات متنوعة">{chosen.map(product=><ProductCard key={product.id} product={product}/>)}</CarouselRail>
  </div></section>;
}

function ShowcaseCard({card,index}){
  const className=`home-showcase-card-v28 home-showcase-card-v28--${card.size}`;
  if(card.link) return <Link href={card.link} className={className}><StoreImage src={card.image} alt={card.title} fill sizes={card.size==='large'?'(max-width: 620px) 86vw, 45vw':'(max-width: 620px) 64vw, 24vw'}/><div><span>{String(index+1).padStart(2,'0')}</span><strong>{card.title}</strong>{card.description&&<small>{card.description}</small>}</div></Link>;
  return <article className={className}><StoreImage src={card.image} alt={card.title} fill sizes={card.size==='large'?'(max-width: 620px) 86vw, 45vw':'(max-width: 620px) 64vw, 24vw'}/><div><span>{String(index+1).padStart(2,'0')}</span><strong>{card.title}</strong>{card.description&&<small>{card.description}</small>}</div></article>;
}

function WorkShowcase({home}){
  const cards=parseShowcaseCards(home.showcaseCards);
  if(!cards.length) return null;
  return <section className="section section-v7 home-showcase-section-v28"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">تفاصيل نفذناها</span><h2>{home.showcaseTitle||'من أعمالنا'}</h2><p className="section-copy">نماذج وصور نضيفها باستمرار من لوحة الإدارة.</p></div></div>
    <CarouselRail label={home.showcaseTitle||'من أعمالنا'} kind="showcase">{cards.map((card,index)=><ShowcaseCard key={`${card.title}-${index}`} card={card} index={index}/>)}</CarouselRail>
  </div></section>;
}

async function EmptyCatalogHint(){
  const total=await prisma.product.count({where:{active:true}});
  if(total) return null;
  return <div className="container"><div className="admin-template-box">ستتوفر تشكيلتنا هنا قريباً. يسعدنا مساعدتك عبر صفحة التواصل.</div></div>;
}

function SectionSkeleton(){ return <section className="section"><PageSkeleton compact/></section>; }

export default async function Home(){
  const home=await getHomeSettings();
  return <main id="main-content">
    <section className="hero-full-v27" aria-label="Atabeh Royal Carpet" style={{backgroundImage:`url("${home.heroPoster}")`}}>
      <video className="hero-full-video-v27" autoPlay muted loop playsInline preload="none" poster={home.heroPoster} aria-hidden="true"><source src={home.heroVideo}/></video>
      <div className="container hero-content-v27"><div className="hero-copy-v27">
        <span className="hero-kicker-v24"><span aria-hidden="true"/> Atabeh Royal Carpet</span>
        <h1>سجاد يغيّر <em>إحساس المكان.</em></h1>
        <p>من أول لون إلى آخر تفصيلة، اختر سجادة تناسب بيتك ومقاسك. شاهد السعر بوضوح قبل أن تقرر.</p>
        <div className="hero-actions-v24"><Link className="btn btn-primary" href="/shop">تسوّق المجموعة <span aria-hidden="true">↖</span></Link><Link className="hero-category-link" href="#collections">اكتشف الأقسام <span aria-hidden="true">←</span></Link></div>
        <div className="hero-index-v24"><span>عتبة للسجاد</span><span>اللون. النقشة. المقاس.</span></div>
      </div></div>
    </section>

    <div className="shopping-strip"><div className="container"><span><Icon name="grid" size={18}/> خيارات لكل ذوق</span><span><Icon name="eye" size={18}/> تفاصيل النسيج عن قرب</span><span><Icon name="cart" size={18}/> سعر واضح حسب المقاس</span></div></div>
    <Suspense fallback={<SectionSkeleton/>}><CategorySection/></Suspense>
    <Suspense fallback={null}><SaleSection/></Suspense>
    <Suspense fallback={<SectionSkeleton/>}><BestSection/></Suspense>
    <Suspense fallback={<SectionSkeleton/>}><MixedDiscoverySection/></Suspense>
    <Suspense fallback={null}><EmptyCatalogHint/></Suspense>
    <Suspense fallback={<SectionSkeleton/>}><NewSection/></Suspense>
    <WorkShowcase home={home}/>

    <section className="section section-v7 trust-section-v7"><div className="container trust-grid-v7"><div><Icon name="shield"/><span><b>تفاصيل واضحة</b><small>شاهد اللون والنقشة والنسيج.</small></span></div><div><Icon name="lock"/><span><b>على مقاسك</b><small>اختر من المقاسات المتاحة.</small></span></div><div><Icon name="cart"/><span><b>طلب سهل</b><small>اختيار سريع وخطوات واضحة.</small></span></div><div><Icon name="truck"/><span><b>نساعدك تختار</b><small>تواصل معنا عبر واتساب.</small></span></div></div></section>
  </main>;
}
