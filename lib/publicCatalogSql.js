import 'server-only';

import { Pool } from 'pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

const poolsByRequest=new WeakMap();
let localPool;

function pool(){
  let cloudflare;
  try{cloudflare=getCloudflareContext()}catch{}
  const connectionString=cloudflare?.env?.HYPERDRIVE?.connectionString||process.env.DATABASE_URL;
  if(!connectionString)throw new Error('DATABASE_URL_NOT_CONFIGURED');
  const context=cloudflare?.ctx;
  if(context&&typeof context==='object'){
    let value=poolsByRequest.get(context);
    if(!value){value=new Pool({connectionString,max:1,idleTimeoutMillis:1000,connectionTimeoutMillis:10000});poolsByRequest.set(context,value)}
    return value;
  }
  if(!localPool)localPool=new Pool({connectionString,max:1,idleTimeoutMillis:1000,connectionTimeoutMillis:10000});
  return localPool;
}

export async function readNavigationCatalog(){
  const [categories,products]=await Promise.all([
    pool().query('SELECT "id","name","slug","image" FROM "Category" WHERE "active"=TRUE ORDER BY "sortOrder" ASC,"name" ASC LIMIT 24'),
    pool().query('SELECT p."id",p."name",p."slug",p."basePrice",p."compareAt",p."image",p."categoryId",p."isNew",p."updatedAt",json_build_object(\'id\',c."id",\'name\',c."name") AS "category" FROM "Product" p JOIN "Category" c ON c."id"=p."categoryId" WHERE p."active"=TRUE ORDER BY p."bestseller" DESC,p."featured" DESC,p."updatedAt" DESC LIMIT 36')
  ]);
  return {categories:categories.rows,products:products.rows};
}

export async function readCatalogFilterOptions(){
  const [categories,variants]=await Promise.all([
    pool().query('SELECT "id","name","slug" FROM "Category" WHERE "active"=TRUE ORDER BY "sortOrder" ASC'),
    pool().query(`
      SELECT DISTINCT "size",NULL::text AS "pattern",''::text AS "sku"
      FROM "Variant" WHERE "active"=TRUE AND "size" IS NOT NULL AND "sku" NOT LIKE 'AT-SIMPLE-%'
      UNION ALL
      SELECT DISTINCT NULL::text AS "size","pattern",''::text AS "sku"
      FROM "Variant" WHERE "active"=TRUE AND "pattern" IS NOT NULL
      LIMIT 200
    `)
  ]);
  return {categories:categories.rows,variantOptions:variants.rows};
}

export async function readShopProducts(where={},orderBy=[],limit=60,withDescription=false,offset=0){
  const params=[];
  const add=value=>{params.push(value);return `$${params.length}`};
  const conditions=['p."active"=TRUE'];
  if(where.category?.slug)conditions.push(`c."slug"=${add(where.category.slug)}`);
  if(where.isNew===true)conditions.push('p."isNew"=TRUE');
  if(where.bestseller===true)conditions.push('p."bestseller"=TRUE');
  if(where.compareAt?.not===null)conditions.push('p."compareAt" IS NOT NULL');
  const variant=where.variants?.some;
  if(variant?.size||variant?.pattern){
    const checks=['vf."active"=TRUE','vf."productId"=p."id"'];
    if(variant.size)checks.push(`vf."size"=${add(variant.size)}`);
    if(variant.pattern)checks.push(`vf."pattern"=${add(variant.pattern)}`);
    conditions.push(`EXISTS (SELECT 1 FROM "Variant" vf WHERE ${checks.join(' AND ')})`);
  }
  let order='p."featured" DESC,p."bestseller" DESC,p."name" ASC';
  if(orderBy.some(item=>item.basePrice==='asc'))order='p."basePrice" ASC';
  else if(orderBy.some(item=>item.basePrice==='desc'))order='p."basePrice" DESC';
  else if(orderBy.some(item=>item.name==='asc'))order='p."name" ASC';
  const boundedLimit=Math.max(1,Math.min(90,Number(limit)||60));
  const boundedOffset=Math.max(0,Math.min(1000,Number(offset)||0));
  const description=withDescription?',p."description"':'';
  const result=await pool().query(`
    SELECT p."id",p."name",p."slug",p."basePrice",p."compareAt",p."image",p."updatedAt",p."categoryId",p."isNew",p."bestseller",p."featured"${description},
      json_build_object('id',c."id",'name',c."name") AS "category",
      COALESCE(json_agg(json_build_object('id',v."id",'size',v."size",'price',v."price",'color',v."color",'colorHex',v."colorHex",'pattern',v."pattern",'image',v."image",'stock',v."stock",'active',v."active",'updatedAt',v."updatedAt") ORDER BY v."createdAt") FILTER (WHERE v."id" IS NOT NULL),'[]'::json) AS "variants"
    FROM "Product" p
    JOIN "Category" c ON c."id"=p."categoryId"
    LEFT JOIN "Variant" v ON v."productId"=p."id" AND v."active"=TRUE
    WHERE ${conditions.join(' AND ')}
    GROUP BY p."id",c."id"
    ORDER BY ${order}
    LIMIT ${boundedLimit} OFFSET ${boundedOffset}
  `,params);
  return result.rows;
}
