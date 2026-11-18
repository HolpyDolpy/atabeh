import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import { getNavigationCatalog } from '../lib/catalogCache';
import WishlistLink from './WishlistLink';
import LanguageSwitcher from './LanguageSwitcher';
import MobileHeader from './MobileHeader';
import { STORE_BRANCHES } from '../lib/businessIdentity';

export default async function Header(){
  const {categories}=await getNavigationCatalog();
  return <>
    <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
    <header className="clean-header">
      <div className="desktop-header-content">
        <div className="clean-header-utility">
          <div className="container clean-header-utility-inner">
            <span className="clean-utility-note"><i aria-hidden="true"/> سجاد وموكيت نابلس · اختيارات واضحة قبل الزيارة</span>
            <Link prefetch={false} className="clean-admin-link" href="/admin-access"><Icon name="lock" size={14}/> دخول الإدارة</Link>
          </div>
        </div>
        <div className="container clean-header-main">
          <div className="clean-brand-wrap">
            <Link prefetch={false} href="/" className="clean-brand" aria-label="منار العتبة — الصفحة الرئيسية"><StoreImage src="/images/logo.webp" alt="منار العتبة للسجاد والموكيت" priority width={112} height={62} sizes="112px" quality={75}/></Link>
            <span className="clean-brand-note">من نابلس إلى بيتك</span>
          </div>
          <nav className="clean-primary-nav" aria-label="التنقل الرئيسي">
            <Link prefetch={false} className="clean-nav-home" href="/"><span>الرئيسية</span></Link>
            <Link prefetch={false} href="/shop"><span>كل السجاد</span></Link>
            <Link prefetch={false} className="clean-nav-sale" href="/sale"><span>العروض</span></Link>
          </nav>
          <div className="clean-header-actions">
            <form className="clean-search" action="/shop" role="search">
              <input name="q" aria-label="ابحث في السجاد" placeholder="ابحث..." maxLength={80}/>
              <button type="submit" aria-label="بحث"><Icon name="search" size={19}/></button>
            </form>
            <WishlistLink/>
            <LanguageSwitcher/>
            <Link prefetch={false} className="clean-cart" href="/cart" aria-label="سلة التسوق"><Icon name="bag"/><span>السلة</span><b aria-hidden="true">←</b></Link>
          </div>
        </div>
        {categories.length>0&&<nav className="clean-category-nav" aria-label="أنواع السجاد"><div className="container">
          <span className="clean-category-lead">ابدأ من النوع</span>
          <Link prefetch={false} className="clean-category-all" href="/shop">جميع الأنواع</Link>
          {categories.slice(0,8).map(category=><Link prefetch={false} key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}
        </div></nav>}
      </div>
      <MobileHeader categories={categories} branches={STORE_BRANCHES}/>
    </header>
  </>;
}
