'use client';

export default function Error({ reset }) {
  return (
    <main dir="rtl" style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, background: '#171311', color: '#fff', fontFamily: 'inherit', textAlign: 'center' }}>
      <section style={{ display: 'grid', gap: 14, maxWidth: 420 }}>
        <h1 style={{ margin: 0, fontSize: 26 }}>حدث خطأ مؤقت</h1>
        <p style={{ margin: 0, lineHeight: 1.8, color: '#ddd2c6' }}>تعذّر تحميل الصفحة. حاول مرة أخرى أو تواصل معنا عبر واتساب.</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <button type="button" onClick={() => reset()} style={{ minHeight: 46, padding: '0 18px', border: 0, borderRadius: 10, background: '#e4bf67', color: '#28201c', font: 'inherit', fontWeight: 800 }}>إعادة المحاولة</button>
          <a href="https://wa.me/972599085646" target="_blank" rel="noreferrer" style={{ display: 'inline-grid', placeItems: 'center', minHeight: 46, padding: '0 18px', border: '1px solid #e4bf67', borderRadius: 10, color: '#fff', textDecoration: 'none' }}>واتساب</a>
        </div>
      </section>
    </main>
  );
}

