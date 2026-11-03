import Link from 'next/link';
import { guides } from '../../lib/carpetGuides';
import { INSTAGRAM_URL } from '../../lib/businessIdentity';

export const metadata = {
  title: 'أدلة السجاد والموكيت',
  description: 'أدلة من منار عتبة للسجاد والموكيت حول اختيار السجاد وقياس المساحة وطرق العناية العامة.',
  alternates: { canonical: '/guides' }
};

export default function GuidesPage(){
  return <main id="main-content" className="container" style={{padding:'clamp(32px,5vw,70px) 0'}}>
    <p className="eyebrow">دليل اختيار السجاد</p>
    <h1>معلومات تساعدك قبل الشراء</h1>
    <p>ثلاثة أدلة عملية عن المقاسات والتنسيق والعناية. للمقاسات والأسعار الفعلية، ارجع إلى صفحة المنتج.</p>
    <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:18,marginTop:28}}>
      {guides.map(guide=><article key={guide.slug} style={{background:'#fff',border:'1px solid #e8dfd3',borderRadius:14,padding:24}}>
        <h2 style={{fontSize:21}}><Link href={`/guides/${guide.slug}`}>{guide.title}</Link></h2>
        <p>{guide.description}</p><Link className="text-link" href={`/guides/${guide.slug}`}>اقرأ الدليل ←</Link>
      </article>)}
    </div>
    <section aria-label="فيديوهات منار العتبة" style={{marginTop:30,padding:'22px 24px',background:'#FDFBE6',border:'1px solid #e8dfd3',borderRadius:14}}>
      <h2 style={{fontSize:21}}>فيديوهات حقيقية من معرضنا</h2>
      <p>تعرّف على ألوان وتشطيبات أرضيات PVC من خلال فيديو منشور على حساب منار العتبة في إنستغرام. للمقاسات والأسعار والتوافر، اعتمد على تفاصيل المنتجات الحالية.</p>
      <p><a className="text-link" href="https://www.instagram.com/manar_atabeh_company/reel/DeW3h5Ui0GP/" target="_blank" rel="noopener noreferrer">شاهد فيديو أرضيات PVC على إنستغرام</a> · <a className="text-link" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">جميع فيديوهات وصور منار العتبة</a></p>
    </section>
    <p style={{marginTop:30}}>هل تريد رؤية المنتجات؟ <Link className="text-link" href="/shop">تصفح السجاد المتاح</Link>.</p>
  </main>;
}
