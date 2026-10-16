import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';

const navigationQuery=unstable_cache(async()=>{
  const [categories,productCandidates]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{name:true,slug:true}}),
    prisma.product.findMany({where:{active:true},orderBy:{updatedAt:'desc'},take:12,select:{name:true,slug:true,image:true,category:{select:{name:true}}}})
  ]);
  return {categories,productCandidates};
},['navigation-catalog-v1'],{revalidate:600,tags:['catalog']});

const homepageQuery=unstable_cache(async()=>{
  const [categories,best,newItems,saleCandidates,mixedItems,total]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:[{sortOrder:'asc'},{name:'asc'}],take:5}),
    prisma.product.findMany({where:{active:true,bestseller:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:8}),
    prisma.product.findMany({where:{active:true,isNew:true},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{createdAt:'desc'},take:4}),
    prisma.product.findMany({where:{active:true,compareAt:{not:null}},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{updatedAt:'desc'},take:24}),
    prisma.product.findMany({where:{active:true,variants:{some:{active:true,stock:{gt:0}}}},include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},orderBy:{updatedAt:'desc'},take:24}),
    prisma.product.count({where:{active:true}})
  ]);
  return {categories,best,newItems,saleCandidates,mixedItems,total};
},['homepage-catalog-v2'],{revalidate:300,tags:['catalog']});

const filterOptionsQuery=unstable_cache(async()=>{
  const [categories,variantOptions]=await Promise.all([
    prisma.category.findMany({where:{active:true},orderBy:{sortOrder:'asc'}}),
    prisma.variant.findMany({where:{active:true},select:{size:true,pattern:true,sku:true}})
  ]);
  return {categories,variantOptions};
},['catalog-filter-options-v1'],{revalidate:600,tags:['catalog']});

const saleQuery=unstable_cache(()=>prisma.product.findMany({
  where:{active:true,compareAt:{not:null}},
  include:{category:true,variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}},
  orderBy:{updatedAt:'desc'},
  take:120
}),['sale-catalog-v1'],{revalidate:300,tags:['catalog']});

export const getNavigationCatalog=cache(navigationQuery);
export const getHomepageCatalog=cache(homepageQuery);
export const getCatalogFilterOptions=cache(filterOptionsQuery);
export const getSaleCatalog=cache(saleQuery);
