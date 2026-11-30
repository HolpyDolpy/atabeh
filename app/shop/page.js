import { brandedPageMetadata } from '../../lib/seo';
import ShopCatalogClient from '../../components/ShopCatalogClient';

export const dynamic='force-static';
export const revalidate=false;

export const metadata = brandedPageMetadata({
  title: 'تسوّق سجاد وموكيت في نابلس',
  description: 'متجر منار العتبة للسجاد والموكيت في نابلس. قارن موديلات السجاد والألوان والمقاسات والأسعار، وتعرّف على فرعي شارع يافا وغرناطة.',
  path: "/shop"
});

export default function Shop(){
  return <main id="main-content">
    <div className="page-title shop-title shop-title-v5"><div className="container">
      <span className="eyebrow">Manar Al Atabeh Carpets</span>
      <h1>كل السجاد في مكان واحد</h1>
      <p>قارن الأنواع والمقاسات والنقشات، ثم افتح المنتج لمعرفة السعر النهائي قبل زيارة المعرض.</p>
    </div></div>
    <section className="section section-v5"><ShopCatalogClient/></section>
  </main>;
}
