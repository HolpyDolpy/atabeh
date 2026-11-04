import Link from 'next/link';
import '../contact/seo-contact.css';
import { BRAND_AR, BRAND_EN, FACEBOOK_URL, INSTAGRAM_URL, STORE_BRANCHES } from '../../lib/businessIdentity';

export const metadata = {
  title: { absolute: 'محلات سجاد في نابلس | منار العتبة للسجاد والموكيت | Manar Al Atabeh Carpets' },
  description: 'تبحث عن محلات سجاد في نابلس أو معرض موكيت؟ منار العتبة للسجاد والموكيت بفرعين في شارع يافا وشارع غرناطة. تصفّح الموديلات والمقاسات والأسعار.',
  alternates: { canonical: '/carpets-nablus' },
  openGraph: {
    title: 'محلات السجاد والموكيت في نابلس | Manar Al Atabeh Carpets',
    description: 'تعرّف على تشكيلات السجاد والمقاسات المتاحة وفرعَي منار العتبة للسجاد في نابلس.',
    url: '/carpets-nablus'
  }
};

export default function CarpetsNablusPage() {
  return <main id="main-content">
    <section className="atabeh-contact-hero" style={{ background: '#FDFBE6', padding: 'clamp(40px,6vw,80px) 0' }}>
      <div className="container">
        <p className="eyebrow">{BRAND_EN} • Nablus, Palestine</p>
        <h1>سجاد وموكيت في نابلس — {BRAND_AR}</h1>
        <p>تبحث عن <strong>محلات سجاد في نابلس</strong> أو <strong>معرض سجاد وموكيت</strong>؟ لدى {BRAND_AR} فرعان في شارع يافا وشارع غرناطة. شاهد المنتجات والمقاسات والأسعار المعروضة على الموقع قبل زيارتك.</p>
        <Link className="btn btn-primary" href="/shop">شاهد السجاد المتوفر</Link>
      </div>
    </section>

    <section className="container section" aria-label="اختيار السجاد">
      <h2>اختَر السجاد المناسب لبيتك في نابلس</h2>
      <p>تضم تشكيلات متجرنا أنواعاً مختلفة من السجاد والموكيت، وقد تشمل السجاد التركي والبلجيكي والهندي والمصري والقطع اليدوية والسجاد الدائري، حسب التوفّر. يمكنك تصفح كل نوع ومعرفة اللون والنقشة والمقاسات والأسعار المعروضة قبل اتخاذ القرار.</p>
      <p>عند اختيار سجادة لغرفة المعيشة، قِس المساحة واترك فراغاً مناسباً حول الأثاث. للممرات، تأكد من العرض والطول. لبعض المنتجات مقاسات جاهزة، وقد تتاح خيارات مقاس خاص عندما تكون موضحة في صفحة المنتج.</p>
      <p><Link href="/guides/rug-sizes">كيف تختار مقاس السجادة؟</Link> · <Link href="/guides/choose-carpet">كيف تختار نوع السجاد؟</Link> · <Link href="/shop">كل السجاد في المتجر</Link></p>
    </section>

    <section className="container section" aria-label="معارض السجاد في نابلس">
      <h2>أين تجد معارض السجاد والموكيت في نابلس؟</h2>
      <p>لدينا فرعان لاستقبال الزبائن، ويمكنك الاتصال مباشرة لمعرفة أوقات العمل وتوفّر المنتج أو المقاس الذي تبحث عنه.</p>
      <div className="atabeh-contact-grid">
        {STORE_BRANCHES.map(branch => <article className="atabeh-contact-card" key={branch.id}>
          <h3>{branch.name}</h3>
          <p>{branch.address}</p>
          <p><a dir="ltr" href={`tel:${branch.telephone}`}>{branch.phoneDisplay}</a></p>
          <p><Link href={branch.pagePath}>تفاصيل الفرع والتواصل</Link></p>
        </article>)}
      </div>
    </section>

    <section className="container section" aria-label="صور وفيديوهات حقيقية من المعرض">
      <h2>شاهد صور وفيديوهات منار العتبة للسجاد</h2>
      <p>للمساعدة في مقارنة أشكال السجاد وخيارات الأرضيات قبل زيارة أحد فرعينا في نابلس، يمكنك مشاهدة <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">الحساب الرسمي لمنار العتبة على إنستغرام</a> أو <a href="https://www.instagram.com/manar_atabeh_company/reel/DeW3h5Ui0GP/" target="_blank" rel="noopener noreferrer">مقطع عرض أرضيات PVC المنشور على الحساب</a>. يتم تأكيد المواصفات والتوافر الفعلي في صفحات المنتجات أو بالتواصل مع المعرض.</p>
    </section>

    <section className="container section" aria-label="أسئلة شائعة عن السجاد">
      <h2>أسئلة يطرحها زبائن السجاد في نابلس</h2>
      <h3>كيف أعرف سعر السجادة؟</h3>
      <p>افتح صفحة المنتج واختر المقاس المتاح. يعرض المتجر الأسعار وفق مساحة السجادة وطريقة تسعير المنتج، ويمكنك تأكيد التفاصيل معنا قبل الطلب.</p>
      <h3>هل يتوفر سجاد بمقاس خاص؟</h3>
      <p>بعض المنتجات تتيح المقاسات الخاصة، لكن ذلك يعتمد على المنتج نفسه. تظهر الخيارات المتاحة في صفحة المنتج.</p>
      <h3>أين تقع محلات منار العتبة للسجاد في نابلس؟</h3>
      <p>نعم. فرع شارع يافا قرب قاعة القلعة، وفرع شارع غرناطة في وسط البلد، عمارة الدبس.</p>
      <h3>هل يمكن مقارنة أسعار السجاد قبل زيارة المعرض؟</h3>
      <p>نعم، يعرض <Link href="/shop">متجر السجاد الإلكتروني</Link> صور المنتجات ومقاساتها وأسعارها الحالية. اسأل الفرع عن التوفّر قبل الزيارة، خصوصاً إذا كنت تبحث عن مقاس معيّن.</p>
      <h3>هل يوجد موكيت في نابلس لدى منار العتبة؟</h3>
      <p>نوفر السجاد والموكيت في معارضنا في نابلس، وتختلف الخيارات والمقاسات المتاحة حسب التوفّر. تواصل مع أحد الفرعين لمعرفة الخيارات الحالية.</p>
      <h3>ما اسم المتجر الرسمي؟</h3>
      <p>اسمنا {BRAND_EN} — {BRAND_AR}، وهو نشاط مستقل عن المجموعات أو الشركات الأخرى التي تحمل اسم العتبة. تابعنا عبر <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">صفحة فيسبوك المنشورة</a> أو <Link href="/business-info">صفحة الهوية الرسمية</Link>.</p>
    </section>
  </main>;
}
