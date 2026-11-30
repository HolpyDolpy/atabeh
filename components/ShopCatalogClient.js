'use client';

import { useEffect, useState } from 'react';
import CatalogFilters from './CatalogFilters';
import PageSkeleton from './PageSkeleton';
import ProgressiveProductGrid from './ProgressiveProductGrid';

const EMPTY={category:'',filter:'',size:'',pattern:'',q:'',sort:'featured'};

function currentParams(){
  const query=new URLSearchParams(window.location.search);
  return Object.fromEntries(Object.keys(EMPTY).map(key=>[key,String(query.get(key)||EMPTY[key]).slice(0,80)]));
}

function catalogUrl(params,offset=0,includeOptions=false){
  const query=new URLSearchParams();
  for(const [key,value] of Object.entries(params))if(value&&value!==EMPTY[key])query.set(key,value);
  query.set('offset',String(offset));
  if(includeOptions)query.set('includeOptions','1');
  return `/api/catalog?${query}`;
}

async function fetchCatalog(url,retries=2){
  for(let attempt=0;attempt<=retries;attempt++){
    const response=await fetch(url);
    if(response.ok)return response.json();
    if(attempt<retries)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
  throw new Error('CATALOG_FAILED');
}

export default function ShopCatalogClient(){
  const [params,setParams]=useState(EMPTY);
  const [data,setData]=useState(null);
  const [failed,setFailed]=useState(false);

  useEffect(()=>{
    const next=currentParams();
    setParams(next);
    fetchCatalog(catalogUrl(next)).then(productsData=>{
      setData(productsData);
      return fetchCatalog('/api/catalog?optionsOnly=1',1).catch(()=>null).then(options=>{
        if(options)setData(current=>({...current,...options}));
      });
    }).catch(()=>setFailed(true));
  },[]);

  if(failed)return <div className="container"><div className="empty-state"><div className="empty-icon">⌕</div><h3>تعذّر تحميل السجاد مؤقتاً</h3><p>أعد المحاولة لعرض التشكيلة الحالية.</p><button className="btn btn-primary" type="button" onClick={()=>window.location.reload()}>إعادة المحاولة</button></div></div>;
  if(!data)return <div className="container"><PageSkeleton kind="filters"/></div>;

  const categories=Array.isArray(data.categories)?data.categories:[];
  const variantOptions=Array.isArray(data.variantOptions)?data.variantOptions:[];
  const products=Array.isArray(data.products)?data.products:[];
  const rawSizes=[...new Set(variantOptions.filter(v=>!String(v.sku||'').startsWith('AT-SIMPLE-')).map(v=>v.size).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const rawPatterns=[...new Set(variantOptions.map(v=>v.pattern).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const activeCategory=categories.find(category=>category.slug===params.category);
  const activeFilters=[params.q&&`بحث: ${params.q}`,activeCategory?.name,params.size&&`مقاس ${params.size}`,params.pattern&&params.pattern,params.filter==='new'&&'وصل حديثاً',params.filter==='best'&&'الأكثر طلباً',params.filter==='sale'&&'العروض'].filter(Boolean);
  const nextUrl=data.hasMore?catalogUrl(params,Number(data.nextOffset)||products.length):null;

  return <div className="container shop-layout shop-layout-v5">
    <aside id="shop-filters" className="filters filters-v5"><CatalogFilters><form action="/shop"><div className="filter-heading"><b>فلترة النتائج</b><a href="/shop">مسح الكل</a></div><div className="field"><label>بحث</label><div className="filter-search-wrap"><input name="q" defaultValue={params.q} placeholder="اسم، لون، نقشة..." maxLength={80}/><button type="submit" className="filter-search-button" aria-label="بحث">⌕</button></div><p className="field-hint">لا يلزم كتابة الاسم حرفياً؛ سنحاول عرض أقرب النتائج.</p></div><div className="field"><label>النوع</label><select name="category" defaultValue={params.category}><option value="">كل الأنواع</option>{categories.map(category=><option key={category.id||category.slug} value={category.slug}>{category.name}</option>)}</select></div><div className="field"><label>المجموعة</label><select name="filter" defaultValue={params.filter}><option value="">الكل</option><option value="sale">العروض</option><option value="new">وصل حديثاً</option><option value="best">الأكثر طلباً</option></select></div><div className="field"><label>المقاس</label><select name="size" defaultValue={params.size}><option value="">كل المقاسات</option>{rawSizes.map(value=><option key={value} value={value}>{value}</option>)}</select></div><div className="field"><label>النقشة</label><select name="pattern" defaultValue={params.pattern}><option value="">كل النقشات</option>{rawPatterns.map(value=><option key={value} value={value}>{value}</option>)}</select></div><input type="hidden" name="sort" value={params.sort}/><button className="btn btn-primary full" type="submit">عرض النتائج</button></form></CatalogFilters></aside>
    <div><div className="shop-toolbar shop-toolbar-v5"><div><h2>{products.length} منتج معروض</h2><p className="small">{activeFilters.length?activeFilters.join(' • '):'كل المنتجات المتاحة'}</p></div><form className="sort-form-v5" action="/shop"><input type="hidden" name="q" value={params.q}/><input type="hidden" name="category" value={params.category}/><input type="hidden" name="filter" value={params.filter}/><input type="hidden" name="size" value={params.size}/><input type="hidden" name="pattern" value={params.pattern}/><label>ترتيب <select name="sort" defaultValue={params.sort}><option value="featured">مقترح</option><option value="price-asc">السعر: الأقل</option><option value="price-desc">السعر: الأعلى</option><option value="name">الاسم</option></select></label><button className="btn btn-outline" type="submit">تطبيق</button></form></div>
    {activeFilters.length>0&&<div className="active-filter-chips-v5">{activeFilters.map(value=><span key={value}>{value}</span>)}</div>}
    {products.length?<ProgressiveProductGrid products={products} loadUrl={nextUrl}/>:<div className="empty-state"><div className="empty-icon">⌕</div><h3>ما لقينا نتيجة مطابقة</h3><p>جرّب كلمة أقصر أو اسم النوع أو اللون.</p><a className="btn btn-primary" href="/shop">عرض كل المنتجات</a></div>}</div>
  </div>;
}
