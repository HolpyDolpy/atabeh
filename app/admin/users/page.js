import { redirect } from 'next/navigation';
import AdminDeleteButton from '../../../components/AdminDeleteButton';
import { getSessionUser } from '../../../lib/auth';
import { prisma } from '../../../lib/db';

export default async function UsersAdmin(){
  const me=await getSessionUser();
  if(me?.role!=='ADMIN')redirect('/admin-access');
  const users=await prisma.user.findMany({select:{id:true,name:true,email:true,role:true,_count:{select:{orders:true,sessions:true}}},orderBy:{createdAt:'desc'},take:50});
  return <><div className="admin-topbar"><div><h1>المستخدمون</h1><p className="small">إدارة أدوار الحسابات وحذف أي حساب بعد تأكيد واضح.</p></div></div><div className="table-wrap"><table className="table"><thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الطلبات</th><th>الجلسات</th><th>الإجراءات</th></tr></thead><tbody>{users.map(user=><tr key={user.id}><td>{user.name||'-'}</td><td>{user.email}</td><td>{user.role}</td><td>{user._count.orders}</td><td>{user._count.sessions}</td><td><div className="admin-table-actions"><form action={`/api/admin/users/${user.id}/update`} method="post" className="admin-inline-form"><select name="role" defaultValue={user.role}><option value="CUSTOMER">CUSTOMER</option><option value="ADMIN">ADMIN</option></select><button className="btn btn-soft">حفظ</button></form><AdminDeleteButton endpoint={`/api/admin/users/${user.id}/delete`} label="حذف" title="حذف الحساب؟" message={user.id===me.id?'أنت تحذف حساب الإدارة الذي تستخدمه الآن. سيتم تسجيل خروجك فوراً بعد الحذف.':'سيتم حذف الحساب وجلساته نهائياً. الطلبات السابقة ستبقى محفوظة بدون ربطها بالحساب.'} itemName={user.email} redirectTo={user.id===me.id?'/admin-access':'/admin/users'}/></div></td></tr>)}</tbody></table></div></>;
}
