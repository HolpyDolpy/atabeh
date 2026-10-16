import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { PRODUCT_CARD_SELECT, toPublicCategory, toPublicProductCard } from './publicMedia';

const navigationQuery=unstable_cache(async()=>{
  const [categories,productCandidates]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{name:true,slug:true}}),
    prisma.product.findMany({where:{active:true},orderBy:{updatedAt:'desc'},take:12,select:{id:true,name:true,slug:true,image:true,category:{select:{name:true}}}})
  ]);
  return {categories,productCandidates:productCandidates.map(toPublicProductCard)};
},['navigation-catalog-v2'],{revalidate:600,tags:['catalog']});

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
    prisma.variant.findMany({where:{active:true},select:{size:true,pattern:true,sku:true}})
  ]);
  return {categories,variantOptions};
},['catalog-filter-options-v2'],{revalidate:600,tags:['catalog']});

const saleQuery=unstable_cache(async()=>{
  const products=await prisma.product.findMany({
  where:{active:true,compareAt:{not:null}},
  select:PRODUCT_CARD_SELECT,
  orderBy:{updatedAt:'desc'},
  take:120
  });
  return products.map(toPublicProductCard);
},['sale-catalog-v2'],{revalidate:300,tags:['catalog']});

export const getNavigationCatalog=cache(navigationQuery);
export const getHomepageCatalog=cache(homepageQuery);
export const getCatalogFilterOptions=cache(filterOptionsQuery);
export const getSaleCatalog=cache(saleQuery);
