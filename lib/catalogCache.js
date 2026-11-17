import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { PRODUCT_CARD_SELECT, toPublicCategory, toPublicProductCard } from './publicMedia';
import inventoryData from '../prisma/inventory-data.js';

const INVENTORY=inventoryData.default||inventoryData;
const PREVIEW_IMAGES=['/images/rug-1.webp','/images/rug-2.webp','/images/rug-3.webp','/images/rug-beige.webp','/images/rug-blue.webp','/images/rug-burgundy.webp','/images/rug-gray.webp'];
const DEMO_CATEGORIES=Object.entries(INVENTORY.categories||{}).map(([slug,item],index)=>({id:`preview-category-${slug}`,name:item.name,slug,image:PREVIEW_IMAGES[index%PREVIEW_IMAGES.length],sortOrder:index,active:true}));
const DEMO_CATEGORY_MAP=new Map(DEMO_CATEGORIES.map(item=>[item.slug,item]));
const DEMO_PRODUCTS=(INVENTORY.products||[]).slice(0,18).map((item,index)=>{
  const category=DEMO_CATEGORY_MAP.get(item.category)||DEMO_CATEGORIES[0];
  const entries=(item.entries||[]).slice(0,8);
  const variants=entries.map((entry,variantIndex)=>({id:`preview-variant-${index}-${variantIndex}`,sku:`PREVIEW-${index}-${variantIndex}`,size:String(entry.size||'2*3'),color:'افتراضي',colorHex:'#b99f7b',pattern:'النقشة الأصلية',image:null,price:Number(entry.price||item.basePrice||150),stock:8,active:true,updatedAt:new Date('2026-01-01')}));
  return {id:`preview-product-${item.slug}`,name:item.name,slug:`preview-${item.slug}`,description:`${item.name} من تشكيلة منار العتبة للسجاد والموكيت. اختر المقاس المناسب وتواصل مع المعرض للتأكد من التوفر.`,categoryId:category.id,category:{id:category.id,name:category.name},basePrice:Number(item.basePrice||150),compareAt:index%5===0?Number(item.basePrice||150)+40:null,image:PREVIEW_IMAGES[index%PREVIEW_IMAGES.length],gallery:[],active:true,featured:index<8,bestseller:index<10,isNew:index<5,updatedAt:new Date('2026-01-01'),variants};
});

function previewMatches(product,where={}){
  if(where.category?.slug&&product.category?.slug!==where.category.slug&&product.categoryId!==DEMO_CATEGORY_MAP.get(where.category.slug)?.id)return false;
  if(where.isNew===true&&!product.isNew)return false;
  if(where.bestseller===true&&!product.bestseller)return false;
  if(where.compareAt?.not===null&&!product.compareAt)return false;
  const variantWhere=where.variants?.some;
  if(variantWhere&&!product.variants.some(variant=>(!variantWhere.size||variant.size===variantWhere.size)&&(!variantWhere.pattern||variant.pattern===variantWhere.pattern)))return false;
  return true;
}

function previewProducts(where={},orderBy=[],skip=0,limit=24){
  let rows=DEMO_PRODUCTS.filter(product=>previewMatches(product,where));
  const search=where.OR?.map(condition=>condition.name?.contains||condition.description?.contains).find(Boolean);
  if(search){
    const needle=String(search).toLocaleLowerCase('ar');
    rows=rows.filter(product=>[product.name,product.description,...product.variants.flatMap(variant=>[variant.color,variant.pattern,variant.sku])].some(value=>String(value||'').toLocaleLowerCase('ar').includes(needle)));
  }
  if(orderBy.some(item=>item.basePrice==='asc'))rows.sort((a,b)=>a.basePrice-b.basePrice);
  else if(orderBy.some(item=>item.basePrice==='desc'))rows.sort((a,b)=>b.basePrice-a.basePrice);
  else if(orderBy.some(item=>item.name==='asc'))rows.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  else rows.sort((a,b)=>Number(b.featured)-Number(a.featured)||Number(b.bestseller)-Number(a.bestseller));
  return {products:rows.slice(skip,skip+limit).map(({description,...product})=>product),total:rows.length};
}

const navigationQuery=unstable_cache(async()=>{
  const categories=await prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{name:true,slug:true}});
  return {categories,productCandidates:[]};
},['navigation-catalog-v4'],{revalidate:600,tags:['catalog']});

const homepageQuery=unstable_cache(async(featuredProductIds=[],hasExplicitFeaturedSelection=false)=>{
  const ids=Array.isArray(featuredProductIds)?[...new Set(featuredProductIds.filter(id=>typeof id==='string'&&id.length>0))].slice(0,5):[];
  const [categories,productRows]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],take:12,select:{id:true,name:true,slug:true,image:true}}),
    prisma.product.findMany({
      where:{active:true},
      select:PRODUCT_CARD_SELECT,
      orderBy:[{featured:'desc'},{bestseller:'desc'},{isNew:'desc'},{createdAt:'desc'}],
      take:96
    })
  ]);
  const products=productRows.map(toPublicProductCard);
  const featuredById=new Map(products.map(product=>[product.id,product]));
  const featured=ids.length
    ?ids.map(id=>featuredById.get(id)).filter(Boolean)
    :hasExplicitFeaturedSelection
      ?[]
      :products.filter(product=>product.featured).slice(0,8);
  const newItems=products.filter(product=>product.isNew).slice(0,12);
  const bestSellers=products.filter(product=>product.bestseller).slice(0,12);
  return {
    categories:categories.map(toPublicCategory),
    featured,
    newItems,
    bestSellers,
    products,
    saleCandidates:products.filter(product=>product.compareAt!=null),
    mostExpensive:[],
    total:products.length
  };
},['homepage-catalog-v6'],{revalidate:300,tags:['catalog']});

function previewHomepage(featuredProductIds=[],hasExplicitFeaturedSelection=false){
  const ids=new Set(featuredProductIds||[]);
  const featured=hasExplicitFeaturedSelection?DEMO_PRODUCTS.filter(item=>ids.has(item.id)):DEMO_PRODUCTS.filter(item=>item.featured).slice(0,6);
  const products=DEMO_PRODUCTS.map(toPublicProductCard);
  return {
    categories:DEMO_CATEGORIES.slice(0,12).map(toPublicCategory),
    featured:featured.map(toPublicProductCard),
    newItems:products.filter(item=>item.isNew).slice(0,12),
    bestSellers:products.filter(item=>item.bestseller).slice(0,12),
    products,
    saleCandidates:products.filter(product=>product.compareAt!=null),
    mostExpensive:[],
    total:products.length
  };
}

const filterOptionsQuery=unstable_cache(async()=>{
  const [categories,sizes,patterns]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:{sortOrder:'asc'},select:{id:true,name:true,slug:true}}),
    prisma.variant.findMany({where:{active:true,product:{active:true},sku:{not:{startsWith:'AT-SIMPLE-'}}},distinct:['size'],orderBy:{size:'asc'},take:100,select:{size:true}}),
    prisma.variant.findMany({where:{active:true,product:{active:true},pattern:{not:null}},distinct:['pattern'],orderBy:{pattern:'asc'},take:100,select:{pattern:true}})
  ]);
  return {categories,sizes:sizes.map(item=>item.size).filter(Boolean),patterns:patterns.map(item=>item.pattern).filter(Boolean)};
},['catalog-filter-options-v2'],{revalidate:600,tags:['catalog']});

const saleQuery=unstable_cache(async()=>{
  const products=await prisma.product.findMany({
  where:{active:true,compareAt:{not:null}},
  select:PRODUCT_CARD_SELECT,
  orderBy:{updatedAt:'desc'},
  take:48
  });
  return products.map(toPublicProductCard);
},['sale-catalog-v3'],{revalidate:300,tags:['catalog']});

const bestSaleQuery=unstable_cache(async()=>{
  const rows=await prisma.product.findMany({
    where:{active:true,compareAt:{not:null}},
    select:{id:true,basePrice:true,compareAt:true,variants:{where:{active:true,stock:{gt:0}},select:{price:true,stock:true,active:true}}},
    orderBy:{updatedAt:'desc'},
    take:48
  });
  return rows.map(product=>({...product,basePrice:Number(product.basePrice),compareAt:Number(product.compareAt),variants:product.variants.map(variant=>({...variant,price:Number(variant.price)}))}));
},['best-sale-summary-v1'],{revalidate:300,tags:['catalog']});


const shopProductsQuery=unstable_cache(async(where,orderBy,skip,take)=>{
  const [products,total]=await Promise.all([
    prisma.product.findMany({where,orderBy,skip,take,select:PRODUCT_CARD_SELECT}),
    prisma.product.count({where})
  ]);
  return {products:products.map(toPublicProductCard),total};
},['shop-products-v2'],{revalidate:300,tags:['catalog']});

const sitemapProductsQuery=unstable_cache(async()=>{
  return prisma.product.findMany({
    where:{active:true},
    select:{id:true,slug:true,image:true,updatedAt:true},
    orderBy:{updatedAt:'desc'},
    take:5000
  });
},['sitemap-products-v1'],{revalidate:300,tags:['catalog']});

// Dynamic search/filter keys are included in the underlying cache key, while
// the catalog invalidation tag remains shared with product edits.
export const getShopProducts=(where,orderBy,skip=0,take=24)=>
  shopProductsQuery(where,orderBy,skip,take).catch(error=>{
    console.error('Shop catalog unavailable:',error?.code||error?.message||error);
    return previewProducts(where,orderBy,skip,take);
  });

async function withCatalogFallback(label,query,fallback){
  try{return await query()}
  catch(error){
    console.error(`${label} unavailable:`,error?.code||error?.message||error);
    return fallback;
  }
}

export const getNavigationCatalog=cache(()=>withCatalogFallback(
  'Navigation catalog',
  navigationQuery,
  {categories:DEMO_CATEGORIES.slice(0,12),productCandidates:[]}
));
export const getHomepageCatalog=cache((featuredProductIds=[],hasExplicitFeaturedSelection=false)=>withCatalogFallback(
  'Homepage catalog',
  ()=>homepageQuery(featuredProductIds,hasExplicitFeaturedSelection),
  previewHomepage(featuredProductIds,hasExplicitFeaturedSelection)
));
export const getCatalogFilterOptions=cache(()=>withCatalogFallback(
  'Catalog filters',
  filterOptionsQuery,
  {categories:DEMO_CATEGORIES,sizes:[...new Set(DEMO_PRODUCTS.flatMap(product=>product.variants.map(variant=>variant.size)).filter(Boolean))],patterns:[...new Set(DEMO_PRODUCTS.flatMap(product=>product.variants.map(variant=>variant.pattern)).filter(Boolean))]}
));
export const getSaleCatalog=cache(()=>withCatalogFallback('Sale catalog',saleQuery,DEMO_PRODUCTS.filter(product=>product.compareAt).map(toPublicProductCard)));
export const getBestSaleCandidates=cache(()=>withCatalogFallback('Best sale summary',bestSaleQuery,DEMO_PRODUCTS.filter(product=>product.compareAt).map(product=>({id:product.id,basePrice:product.basePrice,compareAt:product.compareAt,variants:product.variants.map(variant=>({price:variant.price,stock:variant.stock,active:variant.active}))}))));
export const getSitemapProducts=cache(()=>withCatalogFallback('Sitemap products',sitemapProductsQuery,DEMO_PRODUCTS.map(product=>({id:product.id,slug:product.slug,image:product.image,updatedAt:product.updatedAt}))));

export function getPreviewProduct(slug){
  return DEMO_PRODUCTS.find(product=>product.slug===slug)||null;
}

export function getPreviewRelatedProducts(productId,categoryId){
  return DEMO_PRODUCTS.filter(product=>product.id!==productId&&product.categoryId===categoryId).slice(0,6).map(toPublicProductCard);
}
