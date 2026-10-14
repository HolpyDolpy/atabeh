import Link from 'next/link';
import { Suspense } from 'react';
import { prisma } from '../lib/db';
import ProductCard from '../components/ProductCard';
import PageSkeleton from '../components/PageSkeleton';
import { Icon } from '../components/Icons';
import { getHomeSettings } from '../lib/siteSettings';
import { isOnSale } from '../lib/sale';
import CarouselRail from '../components/CarouselRail';


async function CategorySection(){
  const categories=await prisma.category.findMany({where:{active:true},orderBy:{sortOrder:'asc'},take:6});
  return <section id="collections" className="section section-v7 category-section-v7"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">اكتشف المجموعة</span><h2>ابدأ من النوع الذي يناسب بيتك</h2><p className="section-copy">سجاد يناسب ذوقك، من أول نظرة.</p></div><Link className="text-link" href="/shop">عرض كل السجاد</Link></div>
    {categories.length?<CarouselRail label="الأقسام" kind="categories">{categories.map((c,i)=><Link key={c.id} className={`category-tile-v7 ${i===0?'category-tile-v7-featured':''}`} href={`/shop?category=${c.slug}`}><img src={c.image||'/images/rug-1.png'} alt={c.name} loading="lazy" decoding="async"/><div><span>تصفح المجموعة</span><strong>{c.name}</strong></div></Link>)}</CarouselRail>:<div className="admin-template-box">نعمل على تجهيز مجموعاتنا. تواصل معنا لمساعدتك في الاختيار.</div>}
  </div></section>;
}

async function BestSection(){
  const best=await prisma.product.findMany({where:{active:true,bestseller:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:8});
  if(!best.length) return null;
  return <section className="section alt section-v7"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">الأكثر طلباً</span><h2>الأقرب إلى ذوقكم</h2></div><Link className="text-link" href="/shop?filter=best">عرض الكل</Link></div><CarouselRail label="الأكثر طلباً">{best.map(p=><ProductCard key={p.id} product={p}/>)}</CarouselRail></div></section>;
}

async function NewSection(){
  const newItems=await prisma.product.findMany({where:{active:true,isNew:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:4});
  if(!newItems.length) return null;
  return <section className="section alt section-v7"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">وصل حديثاً</span><h2>جديد المتجر</h2></div><Link className="text-link" href="/shop?filter=new">عرض الكل</Link></div><CarouselRail label="جديد المتجر">{newItems.map(p=><ProductCard key={p.id} product={p}/>)}</CarouselRail></div></section>;
}

async function SaleSection(){
  const candidates=await prisma.product.findMany({where:{active:true,compareAt:{not:null}},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{updatedAt:'desc'},take:32});
  const products=candidates.filter(isOnSale).slice(0,4);
  if(!products.length)return null;
  return <section className="section section-v7 home-sale-section"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">فرص مختارة</span><h2>عروض تستحق النظرة</h2><p className="section-copy">سعر سابق واضح وسعر اليوم حسب المتر المربع.</p></div><Link className="text-link" href="/sale">كل العروض</Link></div><CarouselRail label="العروض">{products.map(p=><ProductCard key={p.id} product={p}/>)}</CarouselRail></div></section>;
}

function readShowcaseCards(raw){
  try{
    const cards=JSON.parse(raw||'[]');
    if(!Array.isArray(cards))return [];
    return cards.filter(c=>c&&typeof c==='object'&&c.title&&c.image&&c.link).slice(0,24);
  }catch{return []}
}

async function MixedDiscoverySection(){
  const items=await prisma.product.findMany({
    where:{active:true,variants:{some:{active:true,stock:{gt:0}}}},
    include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},
    orderBy:{updatedAt:'desc'},take:60
  });
  if(!items.length)return null;
  const day=Math.floor(Date.now()/86400000);
  const hash=value=>{const s=String(value);let h=(day+1)*2654435761;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
  const shuffled=[...items].sort((a,b)=>hash(a.id)-hash(b.id));
  const chosen=[];const seen=new Set();
  for(const p of shuffled){if(!seen.has(p.categoryId)){chosen.push(p);seen.add(p.categoryId)}if(chosen.length>=4)break}
  for(const p of shuffled){if(chosen.length>=10)break;if(!chosen.some(x=>x.id===p.id))chosen.push(p)}
  return <section className="section section-v7 atabeh-mixed-section"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">اختيارات متجددة</span><h2>من كل زاوية في عتبة</h2><p className="section-copy">تشكيلة متنوعة من المنتجات المتوفرة، تتجدد يومياً.</p></div><Link className="text-link" href="/shop">تصفح كل المنتجات</Link></div>
    <CarouselRail label="اكتشف منتجات متنوعة">{chosen.map(p=><ProductCard key={p.id} product={p}/>)}</CarouselRail>
  </div></section>
}

function WorkShowcase({cards}){
  if(!cards.length)return null;
  return <section className="section section-v7 atabeh-showcase-section"><div className="container">
    <div className="section-head section-head-v7"><div><span className="eyebrow">من أعمالنا</span><h2>لمسات من عتبة على أرض الواقع</h2><p className="section-copy">صور من مشاريعنا ومجموعاتنا — اختر ما يلهمك.</p></div></div>
    <CarouselRail label="من أعمالنا" kind="showcase">{cards.map((card,i)=><Link href={card.link} key={i} className={`atabeh-showcase-card atabeh-showcase-card--${card.size==='large'?'large':'small'}`}>
      <img src={card.image} alt={card.title} loading="lazy" decoding="async"/>
      <span className="atabeh-showcase-caption"><strong>{card.title}</strong>{card.description&&<small>{card.description}</small>}</span>
    </Link>)}</CarouselRail>
  </div></section>
}

async function EmptyCatalogHint(){
  const total=await prisma.product.count({where:{active:true}});
  if(total) return null;
  return <div className="container"><div className="admin-template-box">ستتوفر تشكيلتنا هنا قريباً. يسعدنا مساعدتك عبر صفحة التواصل.</div></div>;
}

function SectionSkeleton(){ return <section className="section"><PageSkeleton compact/></section>; }

export default async function Home(){
  const home=await getHomeSettings();
  const showcaseCards=readShowcaseCards(home.showcaseCards);
  return <main id="main-content">
    <section className="hero-full-v27" aria-label="Atabeh Royal Carpet" style={{backgroundImage:`url("${home.heroPoster}")`}}>
      <video className="hero-full-video-v27" autoPlay muted loop playsInline preload="metadata" poster={home.heroPoster} aria-hidden="true"><source src={home.heroVideo}/></video>
      <div className="container hero-content-v27">
        <div className="hero-copy-v27">
          <span className="hero-kicker-v24"><span aria-hidden="true"/> Atabeh Royal Carpet</span>
          <h1>سجاد يغيّر <em>إحساس المكان.</em></h1>
          <p>من أول لون إلى آخر تفصيلة، اختر سجادة تناسب بيتك ومقاسك. شاهد السعر بوضوح قبل أن تقرر.</p>
          <div className="hero-actions-v24"><Link className="btn btn-primary" href="/shop">تسوّق المجموعة <span aria-hidden="true">↖</span></Link><Link className="hero-category-link" href="#collections">اكتشف الأقسام <span aria-hidden="true">←</span></Link></div>
          <div className="hero-index-v24"><span>عتبة للسجاد</span><span>اللون. النقشة. المقاس.</span></div>
        </div>
      </div>
    </section>

    <div className="shopping-strip"><div className="container"><span><Icon name="grid" size={18}/> خيارات لكل ذوق</span><span><Icon name="eye" size={18}/> تفاصيل النسيج عن قرب</span><span><Icon name="cart" size={18}/> سعر واضح حسب المقاس</span></div></div>
    <Suspense fallback={<SectionSkeleton/>}><CategorySection/></Suspense>
    <Suspense fallback={null}><SaleSection/></Suspense>
    <Suspense fallback={<SectionSkeleton/>}><BestSection/></Suspense>

    <WorkShowcase cards={showcaseCards}/>
    <Suspense fallback={<SectionSkeleton/>}><MixedDiscoverySection/></Suspense>

    <section className="section section-v7 compact-v7"><div className="container"><div className="section-head section-head-v7"><div><span className="eyebrow">كيف تختار؟</span><h2>ثلاث خطوات فقط</h2><p className="section-copy">اختر النوع، ثم المقاس والخيارات، وبعدها أضف للسلة أو تواصل معنا مباشرة.</p></div></div><div className="journey-grid"><div><b>1</b><span><strong>اختر النوع</strong><small>ابدأ من القسم أو استخدم البحث.</small></span></div><div><b>2</b><span><strong>حدد المقاس</strong><small>اختر اللون والنقشة وشاهد السعر حسب المقاس.</small></span></div><div><b>3</b><span><strong>أكمل الطلب</strong><small>أضف للسلة أو أرسله عبر واتساب.</small></span></div></div></div></section>

    <Suspense fallback={null}><EmptyCatalogHint/></Suspense>
    <Suspense fallback={<SectionSkeleton/>}><NewSection/></Suspense>

    <section className="section section-v7 trust-section-v7"><div className="container trust-grid-v7"><div><Icon name="shield"/><span><b>تفاصيل واضحة</b><small>شاهد اللون والنقشة والنسيج.</small></span></div><div><Icon name="lock"/><span><b>على مقاسك</b><small>اختر من المقاسات المتاحة.</small></span></div><div><Icon name="cart"/><span><b>طلب سهل</b><small>اختيار سريع وخطوات واضحة.</small></span></div><div><Icon name="truck"/><span><b>نساعدك تختار</b><small>تواصل معنا عبر واتساب.</small></span></div></div></section>
  </main>;
}
