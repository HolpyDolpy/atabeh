const TEXT_LIMITS={category:80,filter:20,size:40,pattern:80,q:80,sort:20};

export function shopCatalogParams(input={}){
  const value=key=>String(input?.[key]||'').slice(0,TEXT_LIMITS[key]).trim();
  const category=value('category'),filter=value('filter'),size=value('size'),pattern=value('pattern'),q=value('q'),sort=value('sort')||'featured';
  const where={active:true};
  if(category)where.category={slug:category};
  if(filter==='new')where.isNew=true;
  if(filter==='best')where.bestseller=true;
  if(filter==='sale')where.compareAt={not:null};
  if(size||pattern)where.variants={some:{active:true,...(size?{size}:{}),...(pattern?{pattern}:{})}};
  const orderBy=sort==='price-asc'?[{basePrice:'asc'}]:sort==='price-desc'?[{basePrice:'desc'}]:sort==='name'?[{name:'asc'}]:[{featured:'desc'},{bestseller:'desc'},{name:'asc'}];
  return {category,filter,size,pattern,q,sort,where,orderBy};
}

export function shopCatalogUrl(params,offset){
  const query=new URLSearchParams();
  for(const key of ['category','filter','size','pattern','q','sort'])if(params[key])query.set(key,params[key]);
  query.set('offset',String(Math.max(0,Number(offset)||0)));
  return `/api/catalog?${query}`;
}
