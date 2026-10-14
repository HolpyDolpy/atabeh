import Link from 'next/link';
import { Suspense } from 'react';
import HeaderAccount, { HeaderAccountFallback } from './HeaderAccount';
import CategoryBelt from './CategoryBelt';
import MegaMenu from './MegaMenu';
import { Icon } from './Icons';
import { prisma } from '../lib/db';

export default async function Header(){
  const [categories,productCandidates]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{name:true,slug:true}}),
    prisma.product.findMany({where:{active:true},orderBy:{updatedAt:'desc'},take:12,select:{name:true,slug:true,image:true,category:{select:{name:true}}}})
  ]);
  const offset=productCandidates.length?Math.floor(Date.now()/86400000)%productCandidates.length:0;
  const menuProducts=[...productCandidates.slice(offset),...productCandidates.slice(0,offset)].slice(0,3);
  return <>
    <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
    <div className="utilitybar"><div className="container utility-inner">
      <span>عتبة للسجاد — تفاصيل تجعل البيت أجمل</span><span className="utility-sep">•</span><span>دعم مباشر عبر واتساب</span><span className="utility-spacer"/>
    </div></div>

    <header className="header header-v7">
      <div className="container header-main header-main-v7">
        <Link href="/" className="brand brand-v7" aria-label="الصفحة الرئيسية"><img src="/logo.png" alt="Atabeh Royal Carpet"/></Link>

        <form className="site-search site-search-v7" action="/shop" role="search">
          <input name="q" aria-label="ابحث في السجاد" placeholder="ابحث عن سجادة، لون، نقشة أو مقاس..." maxLength={80}/>
          <button className="search-icon-button" type="submit" aria-label="بحث" title="بحث"><Icon name="search" size={20}/></button>
        </form>

        <div className="icon-actions icon-actions-v7">
          <Suspense fallback={<HeaderAccountFallback/>}><HeaderAccount/></Suspense>
          <Link className="icon-link cart-icon-link" href="/cart" aria-label="سلة التسوق"><Icon name="bag"/><span>السلة</span></Link>
        </div>
      </div>

      <div className="navrow navrow-v7"><div className="container navrow-inner navrow-inner-v7">
        <MegaMenu categories={categories} products={menuProducts}/>

        <nav className="primary-nav primary-nav-v7" aria-label="التنقل الرئيسي">
          <Link className="home-nav-link" href="/"><Icon name="home" size={17}/><span>الرئيسية</span></Link>
          <Link href="/shop">كل السجاد</Link>
          <Link className="sale-nav-link" href="/sale"><Icon name="tag" size={16}/> العروض</Link>
          <CategoryBelt categories={categories}/>
          <Link className="nav-help" href="/contact">نساعدك تختار <span aria-hidden="true">↗</span></Link>
        </nav>
      </div></div>
    </header>
  </>;
}
