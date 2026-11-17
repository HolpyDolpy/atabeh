import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BRAND_AR, BRAND_EN, FACEBOOK_URL, STORE_BRANCHES } from '../../../lib/businessIdentity';
import { SITE_URL, absoluteUrl, jsonLd } from '../../../lib/seo';
import '../../contact/seo-contact.css';

export function generateStaticParams() {
  return STORE_BRANCHES.map(branch => ({ branch: branch.id }));
}

const getBranch = id => STORE_BRANCHES.find(branch => branch.id === id);
const branchCopy = {
  yafa: {
    label: 'الفرع الرئيسي في شارع يافا',
    english: 'Carpet store on Yafa Street, Nablus',
    intro: 'زوروا محل سجاد وموكيت منار العتبة في شارع يافا، عين الصبيان، بجانب قاعة القلعة في نابلس. يمكنكم السؤال عن السجاد والموكيت والمقاسات المتاحة قبل زيارة المعرض.',
    detail: 'إذا كنت تبحث عن سجاد لمنزل جديد أو ترغب في مقارنة الألوان والمقاسات لغرفة المعيشة أو النوم، اطلع على تشكيلة المتجر الإلكترونية ثم تواصل مع فرع شارع يافا للاستفسار عن توفّر المنتج.',
    directions: 'المعرض في شارع يافا، عين الصبيان، بالقرب من قاعة القلعة. اتصل بنا للتأكد من المدخل وساعات الدوام قبل الزيارة.'
  },
  granada: {
    label: 'معرض السجاد في شارع غرناطة',
    english: 'Carpet store on Granada Street, central Nablus',
    intro: 'يمكنكم زيارة معرض سجاد وموكيت منار العتبة في شارع غرناطة بوسط مدينة نابلس، عمارة الدبس. يساعدكم الفرع في الاستفسار عن خيارات السجاد والموكيت المتوفرة.',
    detail: 'إذا كنت تتسوّق في وسط البلد وتبحث عن سجادة أو موكيت، يمكنك زيارة معرض شارع غرناطة أو استخدام موقعنا لمراجعة الخيارات والمقاسات قبل الزيارة. قد تختلف المنتجات المتوفرة بين الفرعين.',
    directions: 'يقع الفرع في شارع غرناطة، وسط البلد، عمارة الدبس، نابلس. يُنصح بالاتصال للتأكد من مواعيد العمل وتوافر المنتجات.'
  }
};

export async function generateMetadata({ params }) {
  const { branch: id } = await params;
  const item = getBranch(id);
  if (!item) return { title: 'الفرع غير موجود', robots: { index: false } };
  const copy = branchCopy[id];
  return {
    title: { absolute: `${item.name} | محل سجاد وموكيت في نابلس | ${BRAND_EN}` },
    description: `${BRAND_AR} — ${item.address}. رقم الهاتف ${item.phoneDisplay}. ${copy.english}. الموقع الرسمي ${SITE_URL}.`,
    alternates: { canonical: item.pagePath },
    openGraph: { title: `${item.name} | ${BRAND_EN}`, url: item.pagePath, description: copy.intro }
  };
}

export default async function BranchPage({ params }) {
  const { branch: id } = await params;
  const item = getBranch(id);
  if (!item) notFound();
  const copy = branchCopy[id];
  const pageUrl = absoluteUrl(item.pagePath);
  const storeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Store', '@id': `${SITE_URL}/#store-${item.id}`,
        name: BRAND_EN, alternateName: BRAND_AR, url: pageUrl,
        description: copy.intro,
        telephone: item.telephone, parentOrganization: { '@id': `${SITE_URL}/#organization` },
        image: absoluteUrl('/images/room-living.webp'),
        ...(item.mapsUrl ? { hasMap: item.mapsUrl } : {}),
        address: { '@type': 'PostalAddress', streetAddress: item.streetAddress, addressLocality: 'نابلس', addressRegion: 'محافظة نابلس', addressCountry: 'PS' }
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'تواصل معنا', item: absoluteUrl('/contact') },
          { '@type': 'ListItem', position: 3, name: item.name, item: pageUrl }
        ]
      }
    ]
  };
  return <main id="main-content" className="atabeh-contact">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(storeSchema) }} />
    <section className="atabeh-contact-hero"><div className="container">
      <p className="eyebrow">{BRAND_EN} — {BRAND_AR}</p>
      <h1>{item.name} | {BRAND_AR}</h1>
      <p>{copy.intro}</p>
      <p lang="en" dir="ltr">{copy.english}</p>
    </div></section>
    <section className="container atabeh-contact-grid" aria-label="معلومات المعرض">
      <article className="atabeh-contact-card">
        <h2>عنوان المعرض</h2>
        <p>{item.address}</p>
        <p>{copy.directions}</p>
        <div className="atabeh-contact-links">
          {item.mapsUrl ? <a href={item.mapsUrl} target="_blank" rel="noopener noreferrer">موقع الفرع على خرائط Google</a> : null}
          <a href={`tel:${item.telephone}`}>اتصل بالفرع: {item.phoneDisplay}</a>
        </div>
      </article>
      <article className="atabeh-contact-card">
        <h2>اختيار السجاد والموكيت</h2>
        <p>{copy.detail}</p>
        <p>تصفّح <Link href="/shop">السجاد المتاح</Link> واستعن بـ<Link href="/guides/rug-sizes">دليل المقاسات</Link> قبل التواصل أو زيارة الفرع.</p>
      </article>
    </section>
    <section className="container atabeh-contact-shop">
      <h2>فرعان في نابلس، متجر واحد مستقل</h2>
      <p>هذه الصفحة تخص {BRAND_EN} فقط، ولا تمثّل أي مجموعة أخرى تحمل اسم العتبة. لدينا فرعان في شارع يافا وشارع غرناطة.</p>
      <p>يمكنك متابعة منتجاتنا عبر <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">رابط فيسبوك المنشور على الموقع</a> أو <Link href="/carpets-nablus">الاطلاع على دليل سجاد نابلس</Link>.</p>
      <div className="atabeh-contact-links">
        {STORE_BRANCHES.filter(other => other.id !== item.id).map(other => <Link key={other.id} href={other.pagePath}>الفرع الآخر: {other.name}</Link>)}
        <Link href="/contact">كل معلومات التواصل</Link>
      </div>
    </section>
  </main>;
}
