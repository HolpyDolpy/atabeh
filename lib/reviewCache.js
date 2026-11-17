import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { publicMediaUrl } from './publicMedia';

const SELECT={id:true,productId:true,name:true,city:true,text:true,rating:true,photos:true,createdAt:true};

function publicReview(review){
  return {...review,photos:(review.photos||[]).map((photo,index)=>publicMediaUrl(photo,'review',`${review.id}:${index}`,review.createdAt))};
}

const homeReviews=unstable_cache(async()=>{
  const rows=await prisma.review.findMany({where:{approved:true},select:SELECT,orderBy:{createdAt:'desc'},take:8});
  return rows.map(publicReview);
},['approved-home-reviews-v1'],{revalidate:300,tags:['reviews']});

const productReviews=unstable_cache(async productId=>{
  const rows=await prisma.review.findMany({where:{approved:true,productId},select:SELECT,orderBy:{createdAt:'desc'},take:24});
  return rows.map(publicReview);
},['approved-product-reviews-v1'],{revalidate:300,tags:['reviews']});

export const getApprovedHomeReviews=cache(async()=>{try{return await homeReviews()}catch(error){console.error('Home reviews unavailable:',error?.code||error?.message||error);return []}});
export const getApprovedProductReviews=cache(async productId=>{try{return await productReviews(productId)}catch(error){console.error('Product reviews unavailable:',error?.code||error?.message||error);return []}});
