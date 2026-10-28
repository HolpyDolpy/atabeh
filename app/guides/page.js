import Link from 'next/link';
import { guides } from '../../lib/carpetGuides';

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
    <p style={{marginTop:30}}>هل تريد رؤية المنتجات؟ <Link className="text-link" href="/shop">تصفح السجاد المتاح</Link>.</p>
  </main>;
}
