import { redirect } from 'next/navigation';

export const metadata = { title: 'إعادة تعيين كلمة المرور', robots: { index: false, follow: false } };

export default function ResetPassword() {
  redirect('/');
}
