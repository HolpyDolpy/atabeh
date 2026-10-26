'use client';

import Link from 'next/link';
import { useState } from 'react';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('أدخل بريداً إلكترونياً صحيحاً.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'تعذر إرسال الطلب. حاول لاحقاً.');
      else setMessage(data.message || 'إذا كان الحساب موجوداً، ستصلك رسالة لإعادة تعيين كلمة المرور.');
    } catch {
      setError('تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.');
    } finally { setBusy(false); }
  }

  return <>
    {error && <div className="form-error" role="alert">{error}</div>}
    {message && <div className="form-success" role="status">{message}</div>}
    <form onSubmit={submit} className="auth-form" data-no-global-loading="true">
      <div className="field">
        <label htmlFor="reset-request-email">البريد الإلكتروني</label>
        <input id="reset-request-email" type="email" value={email} autoComplete="email"
          onChange={e => setEmail(e.target.value)} required maxLength={254} disabled={busy}/>
      </div>
      <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
        {busy ? 'جاري الإرسال...' : 'إرسال رابط إعادة التعيين'}
      </button>
    </form>
  </>;
}

export function ResetPasswordForm({ token }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!token || token.length < 40) {
      setError('هذا الرابط غير صالح. اطلب رابط إعادة تعيين جديداً.');
      return;
    }
    if (password.length < 8 || password.length > 200) {
      setError('كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirmPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'تعذر إعادة تعيين كلمة المرور.');
      else window.location.assign('/login?reset=1');
    } catch {
      setError('تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.');
    } finally { setBusy(false); }
  }

  return <>
    {error && <div className="form-error" role="alert">{error}</div>}
    {(!token || token.length < 40) ? (
      <div className="notice">الرابط غير صالح أو غير مكتمل. <Link href="/forgot-password">اطلب رابطاً جديداً</Link></div>
    ) : (
      <form onSubmit={submit} className="auth-form" data-no-global-loading="true">
        <div className="field">
          <label htmlFor="new-password">كلمة المرور الجديدة</label>
          <input id="new-password" type="password" value={password} autoComplete="new-password"
            onChange={e => setPassword(e.target.value)} minLength={8} maxLength={200} required disabled={busy}/>
        </div>
        <div className="field">
          <label htmlFor="confirm-new-password">تأكيد كلمة المرور</label>
          <input id="confirm-new-password" type="password" value={confirmPassword} autoComplete="new-password"
            onChange={e => setConfirmPassword(e.target.value)} minLength={8} maxLength={200} required disabled={busy}/>
        </div>
        <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
          {busy ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}
        </button>
      </form>
    )}
  </>;
}
