import Link from 'next/link';
import { ResendVerificationForm } from '../../components/AuthForms';

export default async function VerifyEmailPage({ searchParams }) {
  const params = await searchParams;
  const email = String(params?.email || '').slice(0,254);
  return <main id="main-content" className="container"><div className="auth-card auth-card-narrow verify-card">
    <img src="/images/logo.webp" alt="Atabeh" className="auth-logo" width="1200" height="1200" decoding="async"/>
    <div className="mail-icon">✉</div>
    <h1>أكد بريدك الإلكتروني</h1>
    <p className="auth-intro">أرسلنا رابط تأكيد إلى بريدك. افتح الرسالة واضغط «تأكيد البريد الإلكتروني». الرابط صالح لمدة 30 دقيقة.</p>
    <div className="notice">قد تصل الرسالة خلال دقيقة. تحقق أيضاً من مجلد الرسائل غير المرغوب فيها (Spam).</div>
    <ResendVerificationForm email={email}/>
    <div className="auth-switch"><Link href="/login">العودة إلى تسجيل الدخول</Link></div>
  </div></main>;
}
