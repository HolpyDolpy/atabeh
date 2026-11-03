import { brandedPageMetadata } from '../../lib/seo';
import Link from 'next/link';
import { BRAND_AR, BRAND_EN, FACEBOOK_URL, INSTAGRAM_URL, STORE_BRANCHES } from '../../lib/businessIdentity';
import './seo-contact.css';

export const metadata = brandedPageMetadata({
  title: "تواصل معنا — فرعا نابلس",
  description: "تواصل مع منار العتبة للسجاد والموكيت في نابلس. فرع شارع يافا 0599085646 وفرع شارع غرناطة 0594393930، ومعلومات المعرضين.",
  path: "/contact"
});

export default function ContactPage() {
  return <main id="main-content" className="atabeh-contact">
    <section className="atabeh-contact-hero"><div className="container">
      <span className="eyebrow">{BRAND_EN} — {BRAND_AR}</span>
      <h1>تواصل مع منار العتبة للسجاد والموكيت في نابلس</h1>
      <p>يسعدنا مساعدتك في اختيار السجاد والموكيت والمقاسات. لدينا <strong>فرعان لاستقبال الزبائن في نابلس</strong>: شارع يافا وشارع غرناطة.</p>
    </div></section>

    <section className="container" aria-label="فرعان في نابلس">
      <div className="atabeh-contact-grid">
        {STORE_BRANCHES.map(branch => <article className="atabeh-contact-card" id={branch.id} key={branch.id}>
          <h2>{branch.name}</h2>
          <p><strong>العنوان:</strong> {branch.address}</p>
          <p><strong>الهاتف:</strong> <a dir="ltr" href={`tel:${branch.telephone}`}>{branch.phoneDisplay}</a></p>
          <div className="atabeh-contact-links">
            <a href={`tel:${branch.telephone}`}>اتصل بالفرع</a>
            <Link href={branch.pagePath}>تفاصيل {branch.name}</Link>
            {branch.id === 'yafa' && <a href="https://wa.me/970599085646" target="_blank" rel="noopener noreferrer">واتساب شارع يافا</a>}
          </div>
        </article>)}
      </div>
      <p className="atabeh-contact-note">للتأكد من ساعات العمل وتوفّر المنتجات في الفرع، يُرجى التواصل هاتفياً قبل الزيارة.</p>
    </section>

    <section className="container atabeh-contact-grid" aria-label="التواصل الاجتماعي">
      <article className="atabeh-contact-card">
        <h2>حسابات منار العتبة للسجاد</h2>
        <p>تابع تشكيلاتنا وعروضنا وأخبار الفرعين عبر صفحاتنا المنشورة.</p>
        <div className="atabeh-contact-links">
          <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">فيسبوك — Manar Al Atabeh Carpets</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">إنستغرام — manar_atabeh_company</a>
        </div>
      </article>
      <article className="atabeh-contact-card">
        <h2>هوية تجارية مستقلة</h2>
        <p>هذا الموقع يمثّل {BRAND_AR} — {BRAND_EN} فقط. نحن نشاط مستقل، ولا يمثّل الموقع الشركات أو المجموعات الأخرى التي تحمل اسم العتبة.</p>
        <p><Link href="/business-info">الهوية الرسمية وتفاصيل المعارض</Link></p>
      </article>
    </section>

    <section className="container atabeh-contact-shop">
      <h2>تبحث عن سجاد في نابلس؟</h2>
      <p>تصفّح الألوان والمقاسات والأسعار المتوفرة، أو اقرأ معلومات <Link href="/carpets-nablus">السجاد والموكيت في نابلس</Link>.</p>
      <Link className="btn btn-primary" href="/shop">تسوّق السجاد</Link>
    </section>
  </main>;
}
