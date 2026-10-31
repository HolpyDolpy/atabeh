import Link from 'next/link';
import './seo-contact.css';

export const metadata = {
  title: 'تواصل معنا في نابلس',
  description: 'Manar Al Atabeh Carpets — تواصل مع منار عتبة للسجاد والموكيت في نابلس، شارع يافا وشارع غرناطة. تصفح السجاد وتواصل عبر حساباتنا الرسمية.',
  alternates: { canonical: '/contact' }
};

export default function ContactPage() {
  return <main id="main-content" className="atabeh-contact">
    <section className="atabeh-contact-hero"><div className="container">
      <span className="eyebrow">Manar Al Atabeh Carpets — منار عتبة للسجاد والموكيت</span>
      <h1>تواصل معنا</h1>
      <p>يسعدنا مساعدتك في اختيار السجاد والموكيت والمقاسات المناسبة. تواصل معنا عبر حساباتنا الرسمية أو زر معارضنا في نابلس.</p>
    </div></section>
    <section className="container atabeh-contact-grid" aria-label="طرق التواصل والمعارض">
      <article className="atabeh-contact-card">
        <h2>معارضنا في نابلس</h2>
        <p><strong>الفرع الرئيسي:</strong> شارع يافا، نابلس.</p>
        <p><strong>فرع شارع غرناطة:</strong> نابلس.</p>
        <p className="atabeh-contact-note">يرجى التأكد من مواعيد الدوام وموقع المدخل قبل الزيارة.</p>
      </article>
      <article className="atabeh-contact-card">
        <h2>تواصل معنا</h2>
        <p>راسلنا للاستفسار عن التصاميم والمقاسات والتوافر. يمكنك استخدام زر واتساب الظاهر في الموقع.</p>
        <div className="atabeh-contact-links">
          <a href="https://www.instagram.com/manar_atabeh_company/" target="_blank" rel="noopener noreferrer">إنستغرام</a>
          <a href="https://www.facebook.com/manaralatabeh/" target="_blank" rel="noopener noreferrer">فيسبوك</a>
        </div>
      </article>
    </section>
    <section className="container atabeh-contact-shop">
      <h2>هل تبحث عن سجادة مناسبة؟</h2>
      <p>تصفح التشكيلات والمقاسات المتوفرة قبل التواصل معنا.</p>
      <Link className="btn btn-primary" href="/shop">تسوّق السجاد</Link>
    </section>
  </main>;
}
