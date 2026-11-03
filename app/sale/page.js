import { brandedPageMetadata } from '../../lib/seo';
import Link from 'next/link';
import { isOnSale } from '../../lib/sale';
import ProductCard from '../../components/ProductCard';
import { Icon } from '../../components/Icons';
import { getSaleCatalog } from '../../lib/catalogCache';

export const revalidate=300;
export const metadata = brandedPageMetadata({
  title: "عروض السجاد والموكيت في نابلس",
  description: "اكتشف عروض السجاد والموكيت لدى منار العتبة للسجاد والموكيت في نابلس. اختر لون السجادة ومقاسها وتعرّف على السعر قبل الطلب.",
  path: "/sale"
});

export default async function SalePage() {
  const candidates=await getSaleCatalog();
  const products = candidates.filter(isOnSale);
  return <main id="main-content">
    <div className="sale-page-hero"><div className="container"><span className="eyebrow"><Icon name="tag" size={17}/> عروض منار العتبة</span><h1>سجاد تحبه، بسعر أجمل.</h1><p>المنتجات التي لها سعر سابق أعلى من السعر الحالي تظهر هنا تلقائياً. اختر المقاس لترى السعر النهائي قبل الطلب.</p></div></div>
    <section className="section sale-page-results"><div className="container"><div className="section-head"><div><span className="eyebrow">اكتشف الفرصة المناسبة</span><h2>{products.length} منتج في العروض</h2></div><Link className="text-link" href="/shop">كل السجاد</Link></div>
      {products.length?<div className="grid products products-v5">{products.map(product=><ProductCard key={product.id} product={product}/>)}</div>:<div className="empty-state"><h2>لا توجد عروض الآن</h2><p>ستظهر الخصومات هنا فور إضافتها من لوحة الإدارة.</p><Link className="btn btn-primary" href="/shop">تصفح كل السجاد</Link></div>}
    </div></section>
  </main>;
}
