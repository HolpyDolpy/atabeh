import { redirect } from 'next/navigation';

export const metadata = { title: 'نسيت كلمة المرور', robots: { index: false, follow: false } };

export default function ForgotPassword() {
  redirect('/');
}
