import { redirect } from 'next/navigation';
import AdminLoginForm from '../../components/AdminLoginForm';
import StoreImage from '../../components/StoreImage';
import { getSessionUser } from '../../lib/auth';

export const dynamic='force-dynamic';

export default async function AdminAccess(){
  const user=await getSessionUser();
  if(user?.role==='ADMIN')redirect('/admin');
  return <main id="main-content" className="container admin-access-page"><div className="auth-card auth-card-narrow">
    <StoreImage src="/images/logo.webp" alt="منار العتبة للسجاد والموكيت" className="auth-logo" width={160} height={90}/>
    <div className="eyebrow">منطقة خاصة</div>
    <h1>دخول الإدارة</h1>
    <p className="auth-intro">هذه الصفحة مخصّصة لإدارة المتجر فقط.</p>
    <AdminLoginForm/>
  </div></main>;
}
