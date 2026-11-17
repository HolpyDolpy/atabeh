import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import { getBestSaleCandidates, getNavigationCatalog } from '../lib/catalogCache';
import WishlistLink from './WishlistLink';
import CartDrawer from './CartDrawer';
import AnnouncementBar from './AnnouncementBar';
import { getSaleSummary, sortByHighestDiscount } from '../lib/sale';

export default async function Header(){
  const [{categories},saleCandidates]=await Promise.all([getNavigationCatalog(),getBestSaleCandidates()]);
  const saleEndDate=process.env.SALE_ENDS_AT||process.env.NEXT_PUBLIC_SALE_ENDS_AT||null;
  const bestProduct=sortByHighestDiscount(saleCandidates,saleEndDate)[0];
  const bestSale=bestProduct?getSaleSummary(bestProduct,{endDate:saleEndDate}):null;
  const offer=bestSale?{id:`${bestProduct.id}-${bestSale.percent}-${bestSale.endsAt||'open'}`,percent:bestSale.percent,countdown:bestSale.countdown}:null;
  return <>
    <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
    <header className="clean-header">
      <AnnouncementBar offer={offer}/>
      <div className="container clean-header-main">
        <div className="clean-brand-wrap">
          <Link prefetch={false} href="/" className="clean-brand" aria-label="منار العتبة — الصفحة الرئيسية"><StoreImage src="/images/logo.webp" alt="منار العتبة للسجاد والموكيت" width={112} height={62} sizes="112px" quality={75}/></Link>
          <span className="clean-brand-note">من نابلس إلى بيتك</span>
        </div>
        <nav className="clean-primary-nav" aria-label="التنقل الرئيسي">
          <Link prefetch={false} className="clean-nav-home" href="/">الرئيسية</Link>
          <Link prefetch={false} href="/shop">كل السجاد</Link>
          <Link prefetch={false} className="clean-nav-sale" href="/sale"><Icon name="tag" size={15}/><span>العروض</span></Link>
        </nav>
        <div className="clean-header-actions">
          <form className="clean-search" action="/shop" role="search">
            <input name="q" aria-label="ابحث في السجاد" placeholder="ابحث..." maxLength={80}/>
            <button type="submit" aria-label="بحث"><Icon name="search" size={19}/></button>
          </form>
          <WishlistLink/>
          <CartDrawer/>
        </div>
      </div>
      {categories.length>0&&<nav className="clean-category-nav" aria-label="أنواع السجاد"><div className="container">
        <span className="clean-category-lead">ابدأ من النوع</span>
        <Link prefetch={false} className="clean-category-all" href="/shop">جميع الأنواع</Link>
        {categories.map(category=><Link prefetch={false} key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}
      </div></nav>}
    </header>
  </>;
}
