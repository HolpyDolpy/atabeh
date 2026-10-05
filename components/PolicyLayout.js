import Link from 'next/link';

export default function PolicyLayout({eyebrow,title,intro,children}){
  return <main id="main-content" className="policy-page">
    <div className="container policy-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{intro}</p></div>
    <div className="container policy-columns"><article className="policy-content">{children}</article><aside className="policy-aside"><b>بحاجة إلى مساعدة؟</b><p>يسعدنا مساعدتك في اختيار السجادة ومتابعة طلبك.</p><Link href="/contact" className="btn btn-outline">تواصل معنا</Link><div className="policy-aside-links"><Link href="/returns">التبديل والإرجاع</Link><Link href="/shipping">الشحن والتوصيل</Link><Link href="/privacy">الخصوصية</Link></div></aside></div>
  </main>;
}
