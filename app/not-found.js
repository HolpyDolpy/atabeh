import Link from 'next/link';

const WHATSAPP_URL = 'https://wa.me/972599085646?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D9%84%D9%85%20%D8%A3%D8%AC%D8%AF%20%D9%85%D8%A7%20%D8%A3%D8%A8%D8%AD%D8%AB%20%D8%B9%D9%86%D9%87%20%D9%81%D9%8A%20%D9%85%D9%88%D9%82%D8%B9%D9%83%D9%85.';

export default function NotFound() {
  return <main id="main-content" className="not-found-page container">
    <div className="not-found-card">
      <p className="eyebrow">منار عتبة للسجاد</p>
      <span className="not-found-code" aria-hidden="true">404</span>
      <h1>هذه الصفحة غير موجودة</h1>
      <p>ربما تغيّر الرابط أو لم تعد الصفحة متاحة. ابحث عن المنتج أو انتقل إلى أحد الأقسام الشائعة.</p>
      <form className="not-found-search" action="/shop" method="get" role="search">
        <label htmlFor="not-found-query">ابحث في السجاد</label>
        <div>
          <input id="not-found-query" name="q" type="search" placeholder="مثلاً: سجاد صالون" />
          <button type="submit">بحث</button>
        </div>
      </form>
      <nav className="not-found-links" aria-label="روابط شائعة">
        <Link href="/">الرئيسية</Link>
        <Link href="/shop">المتجر</Link>
        <Link href="/sale">العروض</Link>
        <Link href="/guides">أدلة السجاد</Link>
      </nav>
      <a className="not-found-whatsapp" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">تواصل معنا عبر واتساب</a>
    </div>
  </main>;
}
