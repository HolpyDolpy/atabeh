import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '../../lib/auth';
import { LoginForm } from '../../components/AuthForms';

export default async function Login({ searchParams }){
  const user = await getSessionUser();
  if (user) redirect(user.role === 'ADMIN' ? '/admin' : '/account');
  const params = await searchParams;
  const verified = params?.verified === '1';
  const reset = params?.reset === '1';

  return <main id="main-content" className="container"><div className="auth-card auth-card-narrow">
    <img src="/images/logo.webp" alt="Atabeh" className="auth-logo" width="1200" height="1200" decoding="async"/>
    <div className="eyebrow">مرحباً بعودتك</div>
    <h1>تسجيل الدخول</h1>
    <p className="auth-intro">ادخل إلى حسابك لمتابعة طلباتك وحفظ بياناتك.</p>
    <LoginForm verified={verified} reset={reset}/>
    <div className="auth-switch compact-auth-switch"><Link href="/forgot-password">نسيت كلمة المرور؟</Link></div>
    <div className="auth-switch"><span>ليس لديك حساب؟</span><Link href="/register">إنشاء حساب جديد</Link></div>
    <div className="auth-switch compact-auth-switch"><span>لم تصلك رسالة التأكيد؟</span><Link href="/verify-email">إعادة الإرسال</Link></div>
    <p className="small auth-security-note">صلاحيات الإدارة لا تظهر إلا للحسابات التي يمنحها الخادم دور المدير.</p>
  </div></main>
}
