'use client';

import { useCallback, useEffect, useState } from 'react';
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

async function fetchCatalog(url,retries=8){
  for(let attempt=0;attempt<=retries;attempt++){
    const response=await fetch(url);
    if(response.ok)return response.json();
    // A new Cloudflare colo may need one extra turn while the bounded
    // catalog response is filled into the regional/R2 cache.
    if(attempt<retries)await new Promise(resolve=>setTimeout(resolve,Math.min(3000,1000*(attempt+1))));
  }
  throw new Error('CATALOG_FAILED');
}

export default function ShopCatalogClient(){
  const [params,setParams]=useState(EMPTY);
  const [data,setData]=useState(null);
  const [failed,setFailed]=useState(false);
  const [loading,setLoading]=useState(true);

  const loadCatalog=useCallback(async(next,includeOptions=false)=>{
    setLoading(true);
    try{
      const productsData=await fetchCatalog(catalogUrl(next));
      const options=includeOptions?await fetchCatalog('/api/catalog?optionsOnly=1',1).catch(()=>null):null;
      setParams(next);
      setData(current=>({...productsData,...(options||{categories:current?.categories||[],variantOptions:current?.variantOptions||[]})}));
      setFailed(false);
    }catch{
      setFailed(true);
    }finally{
      setLoading(false);
    }
  },[]);

  function submit(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const next=Object.fromEntries(Object.keys(EMPTY).map(key=>[key,String(form.get(key)||EMPTY[key]).slice(0,80)]));
    const query=new URLSearchParams(Object.entries(next).filter(([key,value])=>value&&value!==EMPTY[key]));
    window.history.pushState({},'',`/shop${query.toString()?`?${query}`:''}`);
    loadCatalog(next);
  }

  useEffect(()=>{
    const next=currentParams();
    loadCatalog(next,true);
    const onPopState=()=>loadCatalog(currentParams());
    window.addEventListener('popstate',onPopState);
    return ()=>window.removeEventListener('popstate',onPopState);
  },[loadCatalog]);

  if(failed)return <div className="container"><div className="empty-state"><div className="empty-icon">⌕</div><h3>تعذّر تحميل السجاد مؤقتاً</h3><p>أعد المحاولة لعرض التشكيلة الحالية.</p><button className="btn btn-primary" type="button" onClick={()=>window.location.reload()}>إعادة المحاولة</button></div></div>;
  if(!data||loading&&!data.products)return <div className="container"><PageSkeleton kind="filters"/></div>;

  const categories=Array.isArray(data.categories)?data.categories:[];
  const variantOptions=Array.isArray(data.variantOptions)?data.variantOptions:[];
  const products=Array.isArray(data.products)?data.products:[];
  const rawSizes=[...new Set(variantOptions.filter(v=>!String(v.sku||'').startsWith('AT-SIMPLE-')).map(v=>v.size).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const rawPatterns=[...new Set(variantOptions.map(v=>v.pattern).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const activeCategory=categories.find(category=>category.slug===params.category);
  const activeFilters=[params.q&&`بحث: ${params.q}`,activeCategory?.name,params.size&&`مقاس ${params.size}`,params.pattern&&params.pattern,params.filter==='new'&&'وصل حديثاً',params.filter==='best'&&'الأكثر طلباً',params.filter==='sale'&&'العروض'].filter(Boolean);
  const nextUrl=data.hasMore?catalogUrl(params,Number(data.nextOffset)||products.length):null;

  return <div className="container shop-layout shop-layout-v5">
    <aside id="shop-filters" className="filters filters-v5"><CatalogFilters><form action="/shop" onSubmit={submit}><div className="filter-heading"><b>فلترة النتائج</b><a href="/shop">مسح الكل</a></div><div className="field"><label>بحث</label><div className="filter-search-wrap"><input name="q" value={params.q} onChange={event=>setParams(current=>({...current,q:event.target.value}))} placeholder="اسم، لون، نقشة..." maxLength={80}/><button type="submit" className="filter-search-button" aria-label="بحث">⌕</button></div><p className="field-hint">لا يلزم كتابة الاسم حرفياً؛ سنحاول عرض أقرب النتائج.</p></div><div className="field"><label>النوع</label><select name="category" value={params.category} onChange={event=>setParams(current=>({...current,category:event.target.value}))}><option value="">كل الأنواع</option>{categories.map(category=><option key={category.id||category.slug} value={category.slug}>{category.name}</option>)}</select></div><div className="field"><label>المجموعة</label><select name="filter" value={params.filter} onChange={event=>setParams(current=>({...current,filter:event.target.value}))}><option value="">الكل</option><option value="sale">العروض</option><option value="new">وصل حديثاً</option><option value="best">الأكثر طلباً</option></select></div><div className="field"><label>المقاس</label><select name="size" value={params.size} onChange={event=>setParams(current=>({...current,size:event.target.value}))}><option value="">كل المقاسات</option>{rawSizes.map(value=><option key={value} value={value}>{value}</option>)}</select></div><div className="field"><label>النقشة</label><select name="pattern" value={params.pattern} onChange={event=>setParams(current=>({...current,pattern:event.target.value}))}><option value="">كل النقشات</option>{rawPatterns.map(value=><option key={value} value={value}>{value}</option>)}</select></div><input type="hidden" name="sort" value={params.sort}/><button className="btn btn-primary full" type="submit">عرض النتائج</button></form></CatalogFilters></aside>
    <div><div className="shop-toolbar shop-toolbar-v5"><div><h2>{products.length} منتج معروض</h2><p className="small">{activeFilters.length?activeFilters.join(' • '):'كل المنتجات المتاحة'}</p></div><form className="sort-form-v5" action="/shop" onSubmit={submit}><input type="hidden" name="q" value={params.q}/><input type="hidden" name="category" value={params.category}/><input type="hidden" name="filter" value={params.filter}/><input type="hidden" name="size" value={params.size}/><input type="hidden" name="pattern" value={params.pattern}/><label>ترتيب <select name="sort" value={params.sort} onChange={event=>setParams(current=>({...current,sort:event.target.value}))}><option value="featured">مقترح</option><option value="price-asc">السعر: الأقل</option><option value="price-desc">السعر: الأعلى</option><option value="name">الاسم</option></select></label><button className="btn btn-outline" type="submit">تطبيق</button></form></div>
    {activeFilters.length>0&&<div className="active-filter-chips-v5">{activeFilters.map(value=><span key={value}>{value}</span>)}</div>}
    {products.length?<ProgressiveProductGrid products={products} loadUrl={nextUrl}/>:<div className="empty-state"><div className="empty-icon">⌕</div><h3>ما لقينا نتيجة مطابقة</h3><p>جرّب كلمة أقصر أو اسم النوع أو اللون.</p><a className="btn btn-primary" href="/shop">عرض كل المنتجات</a></div>}</div>
  </div>;
}
