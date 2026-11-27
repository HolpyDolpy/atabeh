import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { PRODUCT_CARD_SELECT, toPublicCategory, toPublicProductCard } from './publicMedia';
import inventoryData from '../prisma/inventory-data.js';

const INVENTORY=inventoryData.default||inventoryData;
const PREVIEW_IMAGES=['/images/room-rug-preview.webp','/images/room-living.webp','/images/room-majlis.webp','/images/room-bedroom.webp'];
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

function previewProducts(where={},orderBy=[],limit=60,withDescription=false){
  let rows=DEMO_PRODUCTS.filter(product=>previewMatches(product,where));
  if(orderBy.some(item=>item.basePrice==='asc'))rows.sort((a,b)=>a.basePrice-b.basePrice);
  else if(orderBy.some(item=>item.basePrice==='desc'))rows.sort((a,b)=>b.basePrice-a.basePrice);
  else if(orderBy.some(item=>item.name==='asc'))rows.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  else rows.sort((a,b)=>Number(b.featured)-Number(a.featured)||Number(b.bestseller)-Number(a.bestseller));
  return rows.slice(0,limit).map(product=>withDescription?product:(({description,...rest})=>rest)(product));
}

// The header needs only a small, public preview of products. Do not reuse the
// full product-card projection here: the header renders on every public route
// and the variants/gallery fields make the first Worker render exceed the
// Cloudflare Free CPU ceiling.
const NAVIGATION_PRODUCT_SELECT={
  id:true,
  name:true,
  slug:true,
  basePrice:true,
  compareAt:true,
  image:true,
  categoryId:true,
  isNew:true,
  category:{select:{id:true,name:true}}
};

const navigationQuery=unstable_cache(async()=>{
  const [categories,products]=await Promise.all([
    prisma.category.findMany({
      where:{active:true},
      orderBy:[{sortOrder:'asc'},{name:'asc'}],
      take:24,
      select:{id:true,name:true,slug:true,image:true}
    }),
    prisma.product.findMany({
      where:{active:true},
      orderBy:[{bestseller:'desc'},{featured:'desc'},{updatedAt:'desc'}],
      take:36,
      select:NAVIGATION_PRODUCT_SELECT
    })
  ]);
  const productCounts=new Map();
  for(const product of products) productCounts.set(product.categoryId,(productCounts.get(product.categoryId)||0)+1);
  return {
    categories:categories.map(category=>({...toPublicCategory(category),productCount:productCounts.get(category.id)||0})),
    productCandidates:products.map(toPublicProductCard)
  };
},['navigation-catalog-v4'],{revalidate:600,tags:['catalog']});

const homepageQuery=unstable_cache(async(featuredProductIds=[],hasExplicitFeaturedSelection=false)=>{
  const ids=Array.isArray(featuredProductIds)?[...new Set(featuredProductIds.filter(id=>typeof id==='string'&&id.length>0))].slice(0,5):[];
  const [categories,featuredRows,newItems,quickShopRows]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],take:5,select:{id:true,name:true,slug:true,image:true}}),
    ids.length
      ?prisma.product.findMany({where:{id:{in:ids},active:true},select:PRODUCT_CARD_SELECT})
      :hasExplicitFeaturedSelection
        ?Promise.resolve([])
        :prisma.product.findMany({where:{active:true,featured:true},select:PRODUCT_CARD_SELECT,orderBy:{createdAt:'desc'},take:5}),
    prisma.product.findMany({where:{active:true,isNew:true},select:PRODUCT_CARD_SELECT,orderBy:{createdAt:'desc'},take:4}),
    prisma.product.findMany({where:{active:true,variants:{some:{active:true,stock:{gt:0}}}},select:PRODUCT_CARD_SELECT,orderBy:[{bestseller:'desc'},{featured:'desc'},{updatedAt:'desc'}],take:12}),
  ]);
  const featuredById=new Map(featuredRows.map(product=>[product.id,product]));
  const featured=ids.length?ids.map(id=>featuredById.get(id)).filter(Boolean):featuredRows.slice(0,5);
  return {
    categories:categories.map(toPublicCategory),
    featured:featured.map(toPublicProductCard),
    newItems:newItems.map(toPublicProductCard),
    saleCandidates:quickShopRows.map(toPublicProductCard),
    mostExpensive:[],
    total:featured.length+newItems.length
  };
},['homepage-catalog-v5'],{revalidate:300,tags:['catalog']});

function previewHomepage(featuredProductIds=[],hasExplicitFeaturedSelection=false){
  const ids=new Set(featuredProductIds||[]);
  const featured=hasExplicitFeaturedSelection?DEMO_PRODUCTS.filter(item=>ids.has(item.id)):DEMO_PRODUCTS.filter(item=>item.featured).slice(0,6);
  return {categories:DEMO_CATEGORIES.slice(0,8).map(toPublicCategory),featured:featured.map(toPublicProductCard),newItems:DEMO_PRODUCTS.filter(item=>item.isNew).slice(0,6).map(toPublicProductCard),saleCandidates:DEMO_PRODUCTS.filter(item=>item.variants?.some(variant=>variant.stock>0)).slice(0,12).map(toPublicProductCard),mostExpensive:[],total:featured.length};
}

const filterOptionsQuery=unstable_cache(async()=>{
  const [categories,variantOptions]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:{sortOrder:'asc'},select:{id:true,name:true,slug:true}}),
    prisma.variant.findMany({where:{active:true},take:2000,select:{size:true,pattern:true,sku:true}})
  ]);
  return {categories,variantOptions};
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


const shopProductsQuery=unstable_cache(async(where,orderBy,limit,withDescription)=>{
  return prisma.product.findMany({
    where,
    orderBy,
    take:limit,
    select:{...PRODUCT_CARD_SELECT,...(withDescription?{description:true}:{})}
  });
},['shop-products-v1'],{revalidate:60,tags:['catalog']});

// Dynamic search/filter keys are included in the underlying cache key, while
// the catalog invalidation tag remains shared with product edits.
export const getShopProducts=(where,orderBy,limit,withDescription)=>
  shopProductsQuery(where,orderBy,limit,withDescription).catch(error=>{
    console.error('Shop catalog unavailable:',error?.code||error?.message||error);
    return previewProducts(where,orderBy,limit,withDescription);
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
  {
    categories:DEMO_CATEGORIES.slice(0,12).map(category=>({...category,productCount:DEMO_PRODUCTS.filter(product=>product.categoryId===category.id).length})),
    productCandidates:DEMO_PRODUCTS.slice(0,36).map(toPublicProductCard)
  }
));
export const getHomepageCatalog=cache((featuredProductIds=[],hasExplicitFeaturedSelection=false)=>withCatalogFallback(
  'Homepage catalog',
  ()=>homepageQuery(featuredProductIds,hasExplicitFeaturedSelection),
  previewHomepage(featuredProductIds,hasExplicitFeaturedSelection)
));
export const getCatalogFilterOptions=cache(()=>withCatalogFallback(
  'Catalog filters',
  filterOptionsQuery,
  {categories:DEMO_CATEGORIES,variantOptions:DEMO_PRODUCTS.flatMap(product=>product.variants.map(variant=>({size:variant.size,pattern:variant.pattern,sku:variant.sku})))}
));
export const getSaleCatalog=cache(()=>withCatalogFallback('Sale catalog',saleQuery,DEMO_PRODUCTS.filter(product=>product.compareAt).map(toPublicProductCard)));

export function getPreviewProduct(slug){
  return DEMO_PRODUCTS.find(product=>product.slug===slug)||null;
}

export function getPreviewRelatedProducts(productId,categoryId){
  return DEMO_PRODUCTS.filter(product=>product.id!==productId&&product.categoryId===categoryId).slice(0,6).map(toPublicProductCard);
}
