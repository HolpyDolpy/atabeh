import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { PRODUCT_CARD_SELECT, toPublicCategory, toPublicProductCard } from './publicMedia';

const navigationQuery=unstable_cache(async()=>{
  const [categories,productCandidates]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{name:true,slug:true}}),
    prisma.product.findMany({where:{active:true},orderBy:{updatedAt:'desc'},take:3,select:{id:true,name:true,slug:true,image:true,updatedAt:true,category:{select:{name:true}}}})
  ]);
  return {categories,productCandidates:productCandidates.map(toPublicProductCard)};
},['navigation-catalog-v3'],{revalidate:600,tags:['catalog']});

const homepageQuery=unstable_cache(async()=>{
  const [categories,best,newItems,saleCandidates,mixedItems,total]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],take:5,select:{id:true,name:true,slug:true,image:true}}),
    prisma.product.findMany({where:{active:true,bestseller:true},select:PRODUCT_CARD_SELECT,orderBy:{createdAt:'desc'},take:8}),
    prisma.product.findMany({where:{active:true,isNew:true},select:PRODUCT_CARD_SELECT,orderBy:{createdAt:'desc'},take:4}),
    prisma.product.findMany({where:{active:true,compareAt:{not:null}},select:PRODUCT_CARD_SELECT,orderBy:{updatedAt:'desc'},take:24}),
    prisma.product.findMany({where:{active:true,variants:{some:{active:true,stock:{gt:0}}}},select:PRODUCT_CARD_SELECT,orderBy:{updatedAt:'desc'},take:24}),
    prisma.product.count({where:{active:true}})
  ]);
  return {categories:categories.map(toPublicCategory),best:best.map(toPublicProductCard),newItems:newItems.map(toPublicProductCard),saleCandidates:saleCandidates.map(toPublicProductCard),mixedItems:mixedItems.map(toPublicProductCard),total};
},['homepage-catalog-v3'],{revalidate:300,tags:['catalog']});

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
  shopProductsQuery(where,orderBy,limit,withDescription);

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
  {categories:[],productCandidates:[]}
));
export const getHomepageCatalog=cache(()=>withCatalogFallback(
  'Homepage catalog',
  homepageQuery,
  {categories:[],best:[],newItems:[],saleCandidates:[],mixedItems:[],total:0}
));
export const getCatalogFilterOptions=cache(()=>withCatalogFallback(
  'Catalog filters',
  filterOptionsQuery,
  {categories:[],variantOptions:[]}
));
export const getSaleCatalog=cache(()=>withCatalogFallback('Sale catalog',saleQuery,[]));
