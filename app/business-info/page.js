import Link from 'next/link';
import { BUSINESS_NAME, SITE_URL, jsonLd } from '../../lib/seo';
import { BRAND_AR, FACEBOOK_URL, INSTAGRAM_URL, STORE_BRANCHES } from '../../lib/businessIdentity';

export const metadata = {
  title: 'منار العتبة للسجاد والموكيت | الهوية الرسمية والفروع في نابلس',
  description: 'معلومات Manar Al Atabeh Carpets المستقلة عن المجموعات الأخرى: فرع شارع يافا وفرع شارع غرناطة في نابلس، هواتف التواصل وصفحات فيسبوك وإنستغرام.',
  alternates: { canonical: '/business-info' }
};

const businessInfo = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  '@id': `${SITE_URL}/business-info#aboutpage`,
  mainEntity: { '@id': `${SITE_URL}/#organization` }
};

export default function BusinessInfo() {
  return <main className="container" id="main-content" style={{ maxWidth: 940, padding: 'clamp(32px,5vw,65px) 0' }}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(businessInfo) }} />
    <p className="eyebrow">الهوية الرسمية للمتجر</p>
    <h1>{BRAND_AR} — <span lang="en" dir="ltr">{BUSINESS_NAME}</span></h1>
    <p><strong>{BUSINESS_NAME}</strong> هو الاسم الرسمي لهذا المتجر المستقل في نابلس، فلسطين، وموقعه الإلكتروني هو <a href={SITE_URL}>{SITE_URL}</a>.</p>
    <p>نحن نشاط مستقل، ولسنا الموقع الرسمي لأي شركة أو مجموعة أخرى تحمل اسم «العتبة». المعلومات أدناه تخص فرعَي منار العتبة للسجاد والموكيت فقط.</p>

    <section aria-label="فرعا المعرض">
      <h2>معارضنا: فرعان في نابلس</h2>
      {STORE_BRANCHES.map(branch => <article key={branch.id} style={{ padding: '14px 0', borderBottom: '1px solid #e8dec8' }}>
        <h3>{branch.name}</h3>
        <p>العنوان: {branch.address}</p>
        <p>الهاتف: <a dir="ltr" href={`tel:${branch.telephone}`}>{branch.phoneDisplay}</a></p>
        <p><Link href={branch.pagePath}>تفاصيل {branch.name}</Link></p>
      </article>)}
      <p><Link href="/contact">تفاصيل التواصل مع الفرعين</Link></p>
    </section>

    <section><h2>الحسابات المنشورة للتواصل</h2>
      <p><a href={FACEBOOK_URL} rel="noopener noreferrer" target="_blank">Facebook — Manar Al Atabeh Carpets</a></p>
      <p><a href={INSTAGRAM_URL} rel="noopener noreferrer" target="_blank">Instagram — manar_atabeh_company</a></p>
    </section>

    <section><h2>ماذا نوفّر؟</h2>
      <p>تشكيلات من السجاد والموكيت وتصاميم مختلفة للبيوت والمساحات الداخلية، وفق المنتجات والمقاسات المتاحة في المتجر. يمكنك مقارنة الأسعار والمقاسات على صفحات المنتجات قبل التواصل أو الزيارة.</p>
      <p>تصفّح <Link href="/shop">السجاد والموكيت</Link> أو <Link href="/carpets-nablus">دليل شراء السجاد في نابلس</Link> أو <Link href="/guides">أدلة الاختيار والعناية بالسجاد</Link>.</p>
    </section>
  </main>;
}
