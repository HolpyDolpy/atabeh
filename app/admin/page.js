import { requireAdmin } from '../../lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '../../lib/db';
import EmbeddedMediaMigration from '../../components/EmbeddedMediaMigration';

async function loadAdminStats(){
  try{
    const values=await prisma.$transaction([
      prisma.product.count(),
      prisma.category.count(),
      prisma.user.count(),
      prisma.order.count(),
      prisma.order.count({where:{status:'PENDING'}}),
      prisma.order.aggregate({_sum:{total:true},where:{status:{in:['PAID','PROCESSING','SHIPPED','DELIVERED']}}}),
      prisma.variant.count({where:{active:true,stock:{lte:3}}})
    ]);
    return {available:true,values};
  }catch(error){
    // Statistics must never block access to the controls below them. In
    // particular, a temporary aggregate/query failure should not prevent an
    // administrator from repairing or migrating catalog media.
    console.error('Admin dashboard statistics unavailable:',error);
    return {available:false,values:[0,0,0,0,0,{_sum:{total:0}},0]};
  }
}

export default async function AdminHome(){
  if(!await requireAdmin()) redirect('/login');
  const stats=await loadAdminStats();
  const [products,categories,users,orders,pending,revenue,lowStock]=stats.values;
  return <><div className="admin-topbar"><div><h1>لوحة التحكم</h1><p className="small">مركز إدارة المتجر بالكامل.</p></div><Link className="btn btn-primary" href="/shop">فتح المتجر</Link></div>
    {!stats.available&&<div className="notice">تعذر تحميل الإحصائيات مؤقتاً، لكن أدوات الإدارة ما زالت متاحة أدناه.</div>}
    <div className="admin-summary-grid"><div className="admin-summary-card"><span className="small">المنتجات</span><strong>{products}</strong><Link href="/admin/products">إدارة المنتجات</Link></div><div className="admin-summary-card"><span className="small">الأقسام</span><strong>{categories}</strong><Link href="/admin/categories">إدارة الأقسام</Link></div><div className="admin-summary-card"><span className="small">المستخدمون</span><strong>{users}</strong><Link href="/admin/users">إدارة الحسابات</Link></div><div className="admin-summary-card"><span className="small">الطلبات</span><strong>{orders}</strong><Link href="/admin/orders">إدارة الطلبات</Link></div></div>
    <div className="grid stats"><div className="stat"><div className="small">طلبات معلقة</div><h2>{pending}</h2></div><div className="stat"><div className="small">مخزون منخفض ≤ 3</div><h2>{lowStock}</h2></div><div className="stat"><div className="small">إيراد مسجل</div><h2>{Math.round(Number(revenue._sum.total||0))} ₪</h2></div></div>
    <EmbeddedMediaMigration/>
    <div className="admin-card-v6"><h2>ما الذي يمكنك التحكم به؟</h2><p>كل منتج منشور يمكن تعديله أو حذفه، مع التحكم بالصور، معرض الصور، اللون، النقشة، المقاس، السعر والمخزون. ويمكنك كذلك إدارة الأقسام، حالات الطلبات، بيانات الطلبات وأدوار المستخدمين.</p><p className="small">جلسات الدخول، Rate Limit وبيانات الأمان الداخلية غير معروضة للتعديل من الواجهة عمداً حتى لا يتم تعطيل حماية الموقع بالخطأ.</p></div>
  </>;
}
