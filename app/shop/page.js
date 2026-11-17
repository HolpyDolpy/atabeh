import { brandedPageMetadata } from '../../lib/seo';
import Link from 'next/link';
import { Suspense } from 'react';
import CatalogFilters from '../../components/CatalogFilters';
import ProgressiveProductGrid from '../../components/ProgressiveProductGrid';
import PageSkeleton from '../../components/PageSkeleton';
import { getCatalogFilterOptions, getNavigationCatalog, getShopProducts } from '../../lib/catalogCache';
import { beginRouteTiming } from '../../lib/routeTiming';

export const revalidate=300;
const PAGE_SIZE=24;

export const metadata = brandedPageMetadata({
  title: "تسوّق سجاد وموكيت في نابلس",
  description: "متجر منار العتبة للسجاد والموكيت في نابلس. قارن موديلات السجاد والألوان والمقاسات والأسعار، وتعرّف على فرعي شارع يافا وغرناطة.",
  path: "/shop"
});

async function ShopContent({params}){
  const endTiming=beginRouteTiming('/shop/data');
  try{
  const category=String(params?.category||'').slice(0,80), filter=String(params?.filter||'').slice(0,20), size=String(params?.size||'').slice(0,40), pattern=String(params?.pattern||'').slice(0,80), q=String(params?.q||'').slice(0,80).trim(), sort=String(params?.sort||'featured').slice(0,20),page=Math.max(1,Math.min(500,Number.parseInt(String(params?.page||'1'),10)||1));
  const where={active:true};
  if(category) where.category={slug:category};
  if(filter==='new') where.isNew=true;
  if(filter==='best') where.bestseller=true;
  if(filter==='sale') where.compareAt={not:null};
  if(size||pattern) where.variants={some:{active:true,...(size?{size}:{}),...(pattern?{pattern}:{})}};
  if(q)where.OR=[
    {name:{contains:q,mode:'insensitive'}},
    {description:{contains:q,mode:'insensitive'}},
    {category:{name:{contains:q,mode:'insensitive'}}},
    {variants:{some:{active:true,OR:[{color:{contains:q,mode:'insensitive'}},{pattern:{contains:q,mode:'insensitive'}},{sku:{contains:q,mode:'insensitive'}}]}}}
  ];
  const orderBy = sort==='price-asc'?[{basePrice:'asc'}]:sort==='price-desc'?[{basePrice:'desc'}]:sort==='name'?[{name:'asc'}]:[{featured:'desc'},{bestseller:'desc'},{name:'asc'}];
  const [{products,total},navigationCatalog]=await Promise.all([
    getShopProducts(where,orderBy,(page-1)*PAGE_SIZE,PAGE_SIZE),
    getNavigationCatalog()
  ]);
  // A known-empty category has no useful size/pattern choices. Avoid the
  // separate 2,000-variant filter scan and reuse the navigation categories.
  const emptyUnfilteredCategory=Boolean(category)&&!filter&&!size&&!pattern&&!q&&products.length===0;
  const filterOptions=emptyUnfilteredCategory
    ?{categories:navigationCatalog.categories,sizes:[],patterns:[]}
    :await getCatalogFilterOptions();
  const {categories,sizes:rawSizes,patterns:rawPatterns}=filterOptions;
  const activeCategory=categories.find(c=>c.slug===category);
  const activeFilters=[q&&`بحث: ${q}`,activeCategory?.name,size&&`مقاس ${size}`,pattern&&pattern,filter==='new'&&'وصل حديثاً',filter==='best'&&'الأكثر طلباً',filter==='sale'&&'العروض'].filter(Boolean);
  const totalPages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  const pageHref=nextPage=>{
    const query=new URLSearchParams();
    for(const [key,value] of Object.entries({q,category,filter,size,pattern,sort,page:nextPage}))if(value&&!(key==='sort'&&value==='featured')&&!(key==='page'&&value===1))query.set(key,String(value));
    const value=query.toString();return value?`/shop?${value}`:'/shop';
  };

  return <div className="container shop-layout shop-layout-v5">
    <aside id="shop-filters" className="filters filters-v5"><CatalogFilters><form><div className="filter-heading"><b>فلترة النتائج</b><a href="/shop">مسح الكل</a></div><div className="field"><label>بحث</label><div className="filter-search-wrap"><input name="q" defaultValue={q} placeholder="اسم، لون، نقشة..." maxLength={80}/><button type="submit" className="filter-search-button" aria-label="بحث">⌕</button></div><p className="field-hint">لا يلزم كتابة الاسم حرفياً؛ سنحاول عرض أقرب النتائج.</p></div><div className="field"><label>النوع</label><select name="category" defaultValue={category}><option value="">كل الأنواع</option>{categories.map(c=><option key={c.id||c.slug} value={c.slug}>{c.name}</option>)}</select></div><div className="field"><label>المجموعة</label><select name="filter" defaultValue={filter}><option value="">الكل</option><option value="sale">العروض</option><option value="new">وصل حديثاً</option><option value="best">الأكثر طلباً</option></select></div><div className="field"><label>المقاس</label><select name="size" defaultValue={size}><option value="">كل المقاسات</option>{rawSizes.map(v=><option key={v} value={v}>{v}</option>)}</select></div><div className="field"><label>النقشة</label><select name="pattern" defaultValue={pattern}><option value="">كل النقشات</option>{rawPatterns.map(v=><option key={v} value={v}>{v}</option>)}</select></div><input type="hidden" name="sort" value={sort}/><button className="btn btn-primary full" type="submit">عرض النتائج</button></form></CatalogFilters></aside>
    <div><div className="shop-toolbar shop-toolbar-v5"><div><h2>{total} منتج</h2><p className="small">{activeFilters.length?activeFilters.join(' • '):'كل المنتجات المتاحة'}</p></div><form className="sort-form-v5"><input type="hidden" name="q" value={q}/><input type="hidden" name="category" value={category}/><input type="hidden" name="filter" value={filter}/><input type="hidden" name="size" value={size}/><input type="hidden" name="pattern" value={pattern}/><label>ترتيب <select name="sort" defaultValue={sort}><option value="featured">مقترح</option><option value="price-asc">السعر: الأقل</option><option value="price-desc">السعر: الأعلى</option><option value="name">الاسم</option></select></label><button className="btn btn-outline" type="submit">تطبيق</button></form></div>
    {activeFilters.length>0&&<div className="active-filter-chips-v5">{activeFilters.map(x=><span key={x}>{x}</span>)}</div>}
    {products.length?<><ProgressiveProductGrid products={products}/>{totalPages>1&&<nav className="shop-pagination" aria-label="صفحات المنتجات">{page>1&&<Link className="btn btn-outline" href={pageHref(page-1)}>الصفحة السابقة</Link>}<span>صفحة {Math.min(page,totalPages)} من {totalPages}</span>{page<totalPages&&<Link className="btn btn-outline" href={pageHref(page+1)}>الصفحة التالية</Link>}</nav>}</>:<div className="empty-state"><div className="empty-icon">⌕</div><h3>ما لقينا نتيجة مطابقة</h3><p>جرّب كلمة أقصر أو اسم النوع أو اللون.</p><a className="btn btn-primary" href="/shop">عرض كل المنتجات</a></div>}</div>
  </div>;
  }finally{endTiming()}
}

export default async function Shop({searchParams}){
  const endTiming=beginRouteTiming('/shop');
  try{
    const params=await searchParams;
    return <main id="main-content"><div className="page-title shop-title shop-title-v5"><div className="container"><span className="eyebrow">Manar Al Atabeh Carpets</span><h1>كل السجاد في مكان واحد</h1><p>قارن الأنواع والمقاسات والنقشات، ثم افتح المنتج لمعرفة السعر النهائي قبل زيارة المعرض.</p></div></div><section className="section section-v5"><Suspense fallback={<div className="container"><PageSkeleton kind="filters"/></div>}><ShopContent params={params}/></Suspense></section></main>;
  }finally{endTiming()}
}
