import Link from 'next/link';
import { ResetPasswordForm } from '../../components/PasswordResetForms';

export const metadata = { title: 'إعادة تعيين كلمة المرور', robots: { index: false, follow: false } };

export default async function ResetPassword({ searchParams }) {
  const params = await searchParams;
  const token = typeof params?.token === 'string' ? params.token : '';
  return <main id="main-content" className="container"><div className="auth-card auth-card-narrow">
    <img src="/logo.png" alt="Atabeh" className="auth-logo"/>
    <div className="eyebrow">حماية الحساب</div>
    <h1>كلمة مرور جديدة</h1>
    <p className="auth-intro">اختر كلمة مرور جديدة لحسابك في عتبة للسجاد.</p>
    <ResetPasswordForm token={token}/>
    <div className="auth-switch"><Link href="/login">العودة إلى تسجيل الدخول</Link></div>
  </div></main>;
}
