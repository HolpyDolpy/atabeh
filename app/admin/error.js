'use client';

import { useEffect } from 'react';

export default function AdminError({ error, reset }) {
  useEffect(() => {
    // Error details remain in the browser console; don't expose DB connection
    // strings or internal stack traces inside the storefront.
    console.error('Atabeh admin page render failed:', error);
  }, [error]);

  return (
    <section className="container" dir="rtl" role="alert" style={{paddingBlock:40}}>
      <div className="admin-card-v6">
        <h1>تعذر فتح صفحة الإدارة</h1>
        <p>حدث خطأ مؤقت أثناء تحميل الصفحة. لم يتم تنفيذ أي تغيير على البيانات من هذه الرسالة.</p>
        <div className="admin-table-actions">
          <button type="button" className="btn btn-primary" onClick={reset}>إعادة المحاولة</button>
          <a className="btn btn-soft" href="/admin">لوحة التحكم</a>
          <a className="btn btn-soft" href="/admin-access">تسجيل الدخول</a>
        </div>
        {error?.digest && <p className="small" style={{marginTop:16}}>
          رقم تتبع الخطأ: {error.digest}
        </p>}
      </div>
    </section>
  );
}
