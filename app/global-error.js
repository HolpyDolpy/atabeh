'use client';

export default function GlobalError({ reset }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: '100svh', display: 'grid', placeItems: 'center', background: '#171311', color: '#fff', fontFamily: 'Arial, sans-serif', textAlign: 'center' }}>
        <main style={{ padding: 24 }}>
          <h1>حدث خطأ مؤقت</h1>
          <p>تعذّر تحميل الموقع. حاول مرة أخرى أو تواصل معنا عبر واتساب.</p>
          <button type="button" onClick={() => reset()} style={{ minHeight: 46, padding: '0 18px', border: 0, borderRadius: 10, background: '#e4bf67', color: '#28201c', fontWeight: 800 }}>إعادة المحاولة</button>
          {' '}
          <a href="https://wa.me/972599085646" target="_blank" rel="noreferrer" style={{ color: '#fff' }}>واتساب</a>
        </main>
      </body>
    </html>
  );
}

