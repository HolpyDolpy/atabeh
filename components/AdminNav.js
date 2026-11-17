import Link from 'next/link';
import { Icon } from './Icons';

export default function AdminNav(){
  return <aside className="admin-side">
    <h2>Atabeh Admin</h2>
    <div className="admin-nav-group">الإدارة</div>
    <Link prefetch={false} href="/admin"><Icon name="home" size={17}/> لوحة التحكم</Link>
    <Link prefetch={false} href="/admin/homepage"><Icon name="home" size={17}/> الصفحة الرئيسية</Link>
    <Link prefetch={false} href="/admin/products"><Icon name="grid" size={17}/> المنتجات والمنشورات</Link>
    <Link prefetch={false} href="/admin/categories"><Icon name="menu" size={17}/> الأقسام</Link>
    <Link prefetch={false} href="/admin/orders"><Icon name="cart" size={17}/> الطلبات</Link>
    <Link prefetch={false} href="/admin/reviews"><Icon name="star" size={17}/> التقييمات</Link>
    <Link prefetch={false} href="/admin/users"><Icon name="user" size={17}/> المستخدمون</Link>
    <div className="admin-nav-group">المتجر</div>
    <Link prefetch={false} href="/shop"><Icon name="eye" size={17}/> عرض المتجر</Link>
    <Link prefetch={false} className="admin-danger-link" href="/logout">تسجيل الخروج</Link>
  </aside>;
}
