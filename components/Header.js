import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import { getNavigationCatalog } from '../lib/catalogCache';

export default async function Header(){
  const {categories}=await getNavigationCatalog();
  return <>
    <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
    <header className="clean-header">
      <div className="container clean-header-main">
        <Link prefetch={false} href="/" className="clean-brand" aria-label="منار العتبة — الصفحة الرئيسية"><StoreImage src="/images/logo.webp" alt="منار العتبة للسجاد والموكيت" priority width={112} height={62} sizes="112px" quality={75}/></Link>
        <nav className="clean-primary-nav" aria-label="التنقل الرئيسي">
          <Link prefetch={false} href="/">الرئيسية</Link>
          <Link prefetch={false} href="/shop">كل السجاد</Link>
          <Link prefetch={false} href="/sale">العروض</Link>
          <Link prefetch={false} href="/contact">الفروع والتواصل</Link>
        </nav>
        <div className="clean-header-actions">
          <form className="clean-search" action="/shop" role="search">
            <input name="q" aria-label="ابحث في السجاد" placeholder="ابحث..." maxLength={80}/>
            <button type="submit" aria-label="بحث"><Icon name="search" size={19}/></button>
          </form>
          <Link prefetch={false} className="clean-cart" href="/cart" aria-label="سلة التسوق"><Icon name="bag"/><span>السلة</span></Link>
        </div>
      </div>
      {categories.length>0&&<nav className="clean-category-nav" aria-label="أنواع السجاد"><div className="container">
        <Link prefetch={false} href="/shop">جميع الأنواع</Link>
        {categories.slice(0,8).map(category=><Link prefetch={false} key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}
      </div></nav>}
    </header>
  </>;
}
