import { requireAdmin } from '../../../lib/auth';
import { redirect } from 'next/navigation';
import { getHomeSettings } from '../../../lib/siteSettings';
import HomepageSettingsForms from '../../../components/HomepageSettingsForms';

export default async function HomepageAdmin(){
  if(!await requireAdmin()) redirect('/login');
  const settings=await getHomeSettings();
  return <><div className="admin-topbar"><div><h1>الصفحة الرئيسية</h1><p className="small">تحكم بفيديو الواجهة وحزام «من أعمالنا» وروابط التواصل من هنا بدون تعديل الكود.</p></div></div><HomepageSettingsForms settings={settings}/></>;
}
