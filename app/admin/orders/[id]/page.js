import { notFound, redirect } from 'next/navigation';
import AdminDeleteButton from '../../../../components/AdminDeleteButton';
import { requireAdmin } from '../../../../lib/auth';
import { prisma } from '../../../../lib/db';

const statuses=['PENDING','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED'];

export default async function OrderEdit({params}){
  if(!await requireAdmin())redirect('/admin-access');
  const {id}=await params;
  const order=await prisma.order.findUnique({where:{id},include:{items:true,user:true}});
  if(!order)notFound();
  return <>
    <div className="admin-topbar"><div><h1>الطلب {order.orderNumber}</h1><p className="small">{order.createdAt.toLocaleString('ar')}</p></div></div>
    <div className="admin-card-v6"><form action={`/api/admin/orders/${order.id}/update`} method="post"><div className="admin-form-grid">
      <div className="field"><label>اسم العميل</label><input name="customerName" defaultValue={order.customerName}/></div>
      <div className="field"><label>الهاتف</label><input name="phone" defaultValue={order.phone}/></div>
      <div className="field"><label>البريد</label><input name="email" defaultValue={order.email}/></div>
      <div className="field"><label>المدينة</label><input name="city" defaultValue={order.city}/></div>
      <div className="field full"><label>العنوان</label><input name="addressLine1" defaultValue={order.addressLine1}/></div>
      <div className="field full"><label>ملاحظات</label><textarea name="notes" defaultValue={order.notes||''}/></div>
      <div className="field"><label>الحالة</label><select name="status" defaultValue={order.status}>{statuses.map(status=><option key={status}>{status}</option>)}</select></div>
      <div className="field"><label>مرجع الدفع</label><input name="paymentRef" defaultValue={order.paymentRef||''}/></div>
    </div><button className="btn btn-primary">حفظ الطلب</button></form></div>
    <div className="admin-card-v6"><h2>عناصر الطلب</h2><div className="table-wrap"><table className="table"><thead><tr><th>المنتج</th><th>SKU</th><th>اللون</th><th>النقشة / السماكة</th><th>المقاس</th><th>الكمية</th><th>الإجمالي</th></tr></thead><tbody>{order.items.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.sku}</td><td>{item.color||'-'}</td><td>{item.pattern||'-'}</td><td>{item.size||'-'}</td><td>{item.quantity}</td><td>{Math.round(Number(item.lineTotal))} ₪</td></tr>)}</tbody></table></div></div>
    <div className="admin-card-v6"><h2>منطقة خطرة</h2><AdminDeleteButton endpoint={`/api/admin/orders/${order.id}/delete`} label="حذف الطلب نهائياً" title="حذف الطلب؟" message="سيتم حذف الطلب وجميع عناصره من قاعدة البيانات." itemName={order.orderNumber} redirectTo="/admin/orders"/></div>
  </>;
}
