import Link from 'next/link';
import { Suspense } from 'react';
import HeaderAccount, { HeaderAccountFallback } from './HeaderAccount';
import MegaMenu from './MegaMenu';
import { Icon } from './Icons';
import { getNavigationCatalog } from '../lib/catalogCache';

export default async function Header(){
  const {categories,productCandidates}=await getNavigationCatalog();
  const offset=productCandidates.length?Math.floor(Date.now()/86400000)%productCandidates.length:0;
  const menuProducts=[...productCandidates.slice(offset),...productCandidates.slice(0,offset)].slice(0,3);
  return <>
    <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
    <div className="utilitybar"><div className="container utility-inner">
      <span>عتبة للسجاد — تفاصيل تجعل البيت أجمل</span><span className="utility-sep">•</span><span>دعم مباشر عبر واتساب</span><span className="utility-spacer"/>
    </div></div>

    <header className="header header-v7">
      <div className="container header-main header-main-v7">
        <Link prefetch={false} href="/" className="brand brand-v7" aria-label="الصفحة الرئيسية"><img src="/images/logo.webp" alt="Atabeh Royal Carpet" width="124" height="68" loading="eager" decoding="async" fetchPriority="high"/></Link>

        <form className="site-search site-search-v7" action="/shop" role="search">
          <input name="q" aria-label="ابحث في السجاد" placeholder="ابحث عن سجادة، لون، نقشة أو مقاس..." maxLength={80}/>
          <button className="search-icon-button" type="submit" aria-label="بحث" title="بحث"><Icon name="search" size={20}/></button>
        </form>

        <div className="icon-actions icon-actions-v7">
          <Suspense fallback={<HeaderAccountFallback/>}><HeaderAccount/></Suspense>
          <Link prefetch={false} className="icon-link cart-icon-link" href="/cart" aria-label="سلة التسوق"><Icon name="bag"/><span>السلة</span></Link>
        </div>
      </div>

      <div className="navrow navrow-v7"><div className="container navrow-inner navrow-inner-v7">
        <MegaMenu categories={categories} products={menuProducts}/>

        <nav className="primary-nav primary-nav-v7" aria-label="التنقل الرئيسي">
          <Link prefetch={false} className="home-nav-link" href="/"><Icon name="home" size={17}/><span>الرئيسية</span></Link>
          <Link prefetch={false} href="/shop">كل السجاد</Link>
          <Link prefetch={false} className="sale-nav-link" href="/sale"><Icon name="tag" size={16}/> العروض</Link>
          <Link prefetch={false} href="/shop?filter=new">وصل حديثاً</Link>
          <Link prefetch={false} href="/about">من نحن</Link>
          <Link prefetch={false} className="nav-help" href="/contact">نساعدك تختار <span aria-hidden="true">↗</span></Link>
        </nav>
      </div></div>
      <nav className="atabeh-types-belt-v32" aria-label="أنواع السجاد">
        <div className="container atabeh-types-inner-v32">
          <span className="atabeh-types-label-v32">الأنواع</span>
          <div className="atabeh-types-scroll-v32">
            <Link prefetch={false} href="/shop" className="atabeh-types-all-v32">كل السجاد</Link>
            {categories.map(category => <Link prefetch={false} key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}
          </div>
          <Link prefetch={false} className="atabeh-types-viewall-v32" href="/shop">تصفّح الكل <span aria-hidden="true">←</span></Link>
        </div>
      </nav>
    </header>
  </>;
}
