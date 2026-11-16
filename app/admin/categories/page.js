import { requireAdmin } from '../../../lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '../../../lib/db';
import CategoryCreateForm from '../../../components/CategoryCreateForm';
import CategoryManageCard from '../../../components/CategoryManageCard';

export default async function CategoriesAdmin(){
  if(!await requireAdmin()) redirect('/admin-access');
  const categories=await prisma.category.findMany({include:{_count:{select:{products:true}}},orderBy:{sortOrder:'asc'}});
  return <><div className="admin-topbar"><div><h1>الأنواع / المنشأ</h1><p className="small">أضف الاسم والصورة فقط؛ النظام ينشئ المعرفات التقنية تلقائياً.</p></div></div>
    <div className="admin-card-v6"><h2>إضافة نوع جديد</h2><CategoryCreateForm/></div>
    {categories.length===0&&<div className="admin-card-v6 admin-template-card"><div className="admin-template-box">لا توجد أنواع مضافة حالياً.</div></div>}
    {categories.map(c=><CategoryManageCard key={c.id} category={JSON.parse(JSON.stringify(c))}/>)}
  </>;
}
