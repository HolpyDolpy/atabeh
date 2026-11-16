import { requireAdmin } from '../../lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '../../lib/db';

// Aggregate dashboard totals inside PostgreSQL rather than issuing seven
// Prisma statements and serializing seven independent result objects on the
// resource-constrained Cloudflare Worker. These are read-only statistics.
async function loadAdminStats(){
  try{
    const rows = await prisma.$queryRaw`
      SELECT
        (SELECT COUNT(*)::integer FROM "Product") AS "products",
        (SELECT COUNT(*)::integer FROM "Category") AS "categories",
        (SELECT COUNT(*)::integer FROM "User") AS "users",
        (SELECT COUNT(*)::integer FROM "Order") AS "orders",
        (SELECT COUNT(*)::integer FROM "Order" WHERE "status" = 'PENDING') AS "pending",
        COALESCE(
          (SELECT SUM("total") FROM "Order"
            WHERE "status" IN ('PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED')),
          0
        ) AS "revenue",
        (SELECT COUNT(*)::integer FROM "Variant"
          WHERE "active" = true AND "stock" <= 3) AS "lowStock"
    `;
    const s=rows[0];
    return {available:true,values:[
      s.products,s.categories,s.users,s.orders,s.pending,
      {_sum:{total:s.revenue}},s.lowStock
    ]};
  }catch(error){
    console.error('Admin dashboard statistics unavailable:',error?.code||error?.message||error);
    return {available:false,values:[0,0,0,0,0,{_sum:{total:0}},0]};
  }
}

export default async function AdminHome(){
  if(!await requireAdmin()) redirect('/admin-access');
  const stats=await loadAdminStats();
  const [products,categories,users,orders,pending,revenue,lowStock]=stats.values;
  return <><div className="admin-topbar"><div><h1>لوحة التحكم</h1><p className="small">مركز إدارة المتجر بالكامل.</p></div><Link className="btn btn-primary" href="/shop">فتح المتجر</Link></div>
    {!stats.available&&<div className="notice">تعذر تحميل الإحصائيات مؤقتاً، لكن أدوات الإدارة ما زالت متاحة أدناه.</div>}
    <div className="admin-summary-grid"><div className="admin-summary-card"><span className="small">المنتجات</span><strong>{products}</strong><Link href="/admin/products">إدارة المنتجات</Link></div><div className="admin-summary-card"><span className="small">الأقسام</span><strong>{categories}</strong><Link href="/admin/categories">إدارة الأقسام</Link></div><div className="admin-summary-card"><span className="small">المستخدمون</span><strong>{users}</strong><Link href="/admin/users">إدارة الحسابات</Link></div><div className="admin-summary-card"><span className="small">الطلبات</span><strong>{orders}</strong><Link href="/admin/orders">إدارة الطلبات</Link></div></div>
    <div className="grid stats"><div className="stat"><div className="small">طلبات معلقة</div><h2>{pending}</h2></div><div className="stat"><div className="small">مخزون منخفض ≤ 3</div><h2>{lowStock}</h2></div><div className="stat"><div className="small">إيراد مسجل</div><h2>{Math.round(Number(revenue._sum.total||0))} ₪</h2></div></div>
    <div className="admin-card-v6"><h2>الوسائط</h2><p className="small">يتم نقل الصور والفيديوهات تلقائياً إلى Cloudflare R2 في الخلفية، دون الحاجة إلى تشغيل نقل ثقيل من لوحة الإدارة.</p></div>
    <div className="admin-card-v6"><h2>ما الذي يمكنك التحكم به؟</h2><p>كل منتج منشور يمكن تعديله أو حذفه، مع التحكم بالصور، معرض الصور، اللون، النقشة، المقاس، السعر والمخزون. ويمكنك كذلك إدارة الأقسام، حالات الطلبات، بيانات الطلبات وأدوار المستخدمين.</p><p className="small">جلسات الدخول، Rate Limit وبيانات الأمان الداخلية غير معروضة للتعديل من الواجهة عمداً حتى لا يتم تعطيل حماية الموقع بالخطأ.</p></div>
  </>;
}
