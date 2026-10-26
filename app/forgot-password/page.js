import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '../../lib/auth';
import { ForgotPasswordForm } from '../../components/PasswordResetForms';

export const metadata = { title: 'نسيت كلمة المرور', robots: { index: false, follow: false } };

export default async function ForgotPassword() {
  const user = await getSessionUser();
  if (user) redirect(user.role === 'ADMIN' ? '/admin' : '/account');
  return <main id="main-content" className="container"><div className="auth-card auth-card-narrow">
    <img src="/logo.png" alt="Atabeh" className="auth-logo"/>
    <div className="eyebrow">استعادة الحساب</div>
    <h1>نسيت كلمة المرور؟</h1>
    <p className="auth-intro">أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة.</p>
    <ForgotPasswordForm/>
    <div className="auth-switch"><Link href="/login">العودة إلى تسجيل الدخول</Link></div>
  </div></main>;
}
