import Link from 'next/link';
import { BUSINESS_NAME, SITE_URL, jsonLd } from '../../lib/seo';

export const metadata={
  title:'معلومات النشاط التجاري',
  description:'Manar Al Atabeh Carpets — الهوية الرسمية وطرق التواصل ومواقع المعارض في نابلس، فلسطين.',
  alternates:{canonical:'/business-info'}
};
const businessInfo={
  '@context':'https://schema.org',
  '@type':'AboutPage',
  '@id':`${SITE_URL}/business-info#aboutpage`,
  mainEntity:{'@id':`${SITE_URL}/#organization`}
};
export default function BusinessInfo(){
  return <main className="container" id="main-content" style={{maxWidth:900,padding:'clamp(32px,5vw,65px) 0'}}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(businessInfo)}}/>
    <p className="eyebrow">الهوية الرسمية للمتجر</p>
    <h1>منار عتبة للسجاد والموكيت — <span lang="en" dir="ltr">{BUSINESS_NAME}</span></h1>
    <p>{BUSINESS_NAME} هو اسم العمل الذي يمثله هذا الموقع. نقدّم السجاد والموكيت في نابلس، فلسطين، مع إمكانية تصفح المنتجات ومقاساتها وأسعارها على الموقع.</p>
    <section><h2>معلومات النشاط</h2><dl>
      <dt>الاسم بالعربية</dt><dd>منار عتبة للسجاد والموكيت</dd>
      <dt>الاسم بالإنجليزية</dt><dd>{BUSINESS_NAME}</dd>
      <dt>الموقع الإلكتروني الرسمي</dt><dd><a href={SITE_URL}>{SITE_URL}</a></dd>
      <dt>الموقع</dt><dd>نابلس، فلسطين — شارع يافا وشارع غرناطة</dd>
    </dl></section>
    <section><h2>حسابات التواصل الرسمية</h2>
      <p><a href="https://www.instagram.com/manar_atabeh_company/" rel="noopener noreferrer" target="_blank">Instagram: manar_atabeh_company</a></p>
      <p><a href="https://www.facebook.com/manaralatabeh/" rel="noopener noreferrer" target="_blank">Facebook: manaralatabeh</a></p>
    </section>
    <section><h2>ما الذي نقدمه؟</h2>
      <p>نوفّر تشكيلة من السجاد والموكيت بتصاميم عصرية وكلاسيكية ومقاسات مختلفة. يوضح كل منتج خياراته المتاحة وسعره، وقد تختلف التشكيلات والتوافر.</p>
      <p>راجع <Link href="/shop">المنتجات</Link>، <Link href="/shipping">معلومات التوصيل</Link>، <Link href="/guides">أدلة الشراء</Link> أو <Link href="/contact">طرق التواصل</Link>.</p>
    </section>
    <p>هذا الموقع خاص بمنار عتبة للسجاد والموكيت. لا يُقصد به تمثيل أي شركة أخرى ذات اسم مشابه.</p>
  </main>;
}
