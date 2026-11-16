import Link from 'next/link';

// Shared by the homepage and its initial streaming fallback so the first
// contentful frame matches the final hero instead of a product-grid skeleton.
export default function HomeHeroContent() {
  return <div className="container hero-content-v27"><div className="hero-copy-v27">
    <span className="hero-kicker-v24"><span aria-hidden="true"/> منار العتبة · نابلس</span>
    <h1>السجادة التي <em>تكمل بيتك.</em></h1>
    <p>تشكيلة مختارة من السجاد والموكيت، بصور واضحة ومقاسات وأسعار يمكنك مراجعتها قبل زيارة المعرض.</p>
    <div className="hero-actions-v24"><Link className="btn btn-primary" href="/shop">تصفّح السجاد</Link><Link className="hero-category-link" href="#collections">اختَر حسب النوع ←</Link></div>
  </div></div>;
}
