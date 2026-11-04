import Link from 'next/link';

// Shared by the homepage and its initial streaming fallback so the first
// contentful frame matches the final hero instead of a product-grid skeleton.
export default function HomeHeroContent() {
  return <div className="container hero-content-v27"><div className="hero-copy-v27">
    <span className="hero-kicker-v24"><span aria-hidden="true"/> Manar Al Atabeh Carpets</span>
    <h1>سجاد يغيّر <em>إحساس المكان.</em></h1>
    <p>منار العتبة للسجاد والموكيت في نابلس. من أول لون إلى آخر تفصيلة، اختر سجادة تناسب بيتك ومقاسك، وشاهد السعر بوضوح قبل أن تقرر.</p>
    <div className="hero-actions-v24"><Link className="btn btn-primary" href="/shop">تسوّق المجموعة <span aria-hidden="true">↖</span></Link><Link className="hero-category-link atabeh-text-hover-v33" href="#collections"><span className="atabeh-word-v33">اكتشف الأقسام</span><span aria-hidden="true">←</span></Link></div>
    <div className="hero-index-v24"><span>منار العتبة للسجاد والموكيت</span><span>اللون. النقشة. المقاس.</span></div>
  </div></div>;
}
