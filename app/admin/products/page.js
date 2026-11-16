import { requireAdmin } from '../../../lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '../../../lib/db';
import ProductCreateForm from '../../../components/ProductCreateForm';
import AdminProductBulkTable from '../../../components/AdminProductBulkTable';

export default async function ProductsAdmin({searchParams}){
  if(!await requireAdmin()) redirect('/admin-access');
  const rawPage=Number.parseInt(String((await searchParams)?.page || '1'),10);
  const page=Number.isSafeInteger(rawPage) && rawPage>0 ? Math.min(rawPage,100000) : 1;
  const pageSize=50;
  const [products,categories,total] = await Promise.all([
    prisma.product.findMany({
      select:{id:true,name:true,slug:true,basePrice:true,compareAt:true,active:true,category:{select:{name:true}},_count:{select:{variants:true}}},
      orderBy:[{updatedAt:'desc'},{id:'desc'}],skip:(page-1)*pageSize,take:pageSize
    }),
    prisma.category.findMany({where:{active:true},orderBy:{sortOrder:'asc'}}),
    prisma.product.count()
  ]);
  const pageCount=Math.max(1,Math.ceil(total/pageSize));
  return <>
    <div className="admin-topbar"><div><h1>المنتجات والمنشورات</h1><p className="small">إدارة جميع المنتجات والمسودات والصور والأسعار.</p></div><Link className="btn btn-primary" href="/admin/catalog-import" prefetch={false}>استيراد أرشيف الصور كمسودات</Link></div>
    <div className="admin-card-v6"><h2>إضافة منتج جديد</h2>
      {categories.length===0?<div className="inline-warning">أضف نوعاً/قسماً أولاً من صفحة «الأنواع / الأقسام»، ثم ارجع لإنشاء المنتج.</div>:
      <ProductCreateForm categories={categories}/>} 
    </div>
    {products.length===0?<div className="admin-card-v6 admin-template-card"><h2>قالب المنتج</h2><div className="admin-template-box">لا توجد منتجات حالياً. بعد إضافة منتج سيظهر هنا مع النوع والسعر وعدد المقاسات/المتغيرات والحالة.</div></div>:
    <AdminProductBulkTable page={page} total={total} products={products.map(p=>({
      id:p.id,name:p.name,slug:p.slug,basePrice:Number(p.basePrice),
      compareAt:p.compareAt==null?null:Number(p.compareAt),active:p.active,
      categoryName:p.category.name,variantCount:p._count.variants
    }))}/>}
    {pageCount>1&&<nav aria-label="صفحات المنتجات" className="admin-table-actions" style={{justifyContent:'center',marginTop:16}}>
      {page>1&&<Link className="btn btn-soft" href={`/admin/products?page=${page-1}`}>السابق</Link>}
      <span className="small">صفحة {page} من {pageCount} — {total} منتج</span>
      {page<pageCount&&<Link className="btn btn-soft" href={`/admin/products?page=${page+1}`}>التالي</Link>}
    </nav>}
  </>;
}
