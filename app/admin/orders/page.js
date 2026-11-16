import { requireAdmin } from '../../../lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '../../../lib/db';
export default async function OrdersAdmin(){
  if(!await requireAdmin()) redirect('/admin-access');
  const orders=await prisma.order.findMany({select:{id:true,orderNumber:true,customerName:true,phone:true,total:true,status:true,createdAt:true,_count:{select:{items:true}}},orderBy:{createdAt:'desc'},take:50});
  return <><div className="admin-topbar"><div><h1>الطلبات</h1><p className="small">عرض وتعديل حالة كل طلب أو فتح تفاصيله.</p></div></div><div className="table-wrap"><table className="table"><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>الحالة</th><th>العناصر</th><th>التاريخ</th><th>الإجراءات</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td>{o.orderNumber}</td><td>{o.customerName}</td><td>{o.phone}</td><td>{Math.round(Number(o.total))} ₪</td><td><span className="admin-badge">{o.status}</span></td><td>{o._count.items}</td><td>{o.createdAt.toLocaleString('ar')}</td><td><Link className="btn btn-soft" href={`/admin/orders/${o.id}`}>فتح</Link></td></tr>)}</tbody></table></div></>;
}
