import { NextResponse } from 'next/server';
import { getCatalogFilterOptions, getShopProducts } from '../../../lib/catalogCache';
import { scoreProduct } from '../../../lib/fuzzySearch';
import { isOnSale } from '../../../lib/sale';
import { shopCatalogParams } from '../../../lib/shopCatalogParams';
import { toPublicProductCard } from '../../../lib/publicMedia';

const PAGE_SIZE=12;

export async function GET(request){
  const url=new URL(request.url);
  if(url.searchParams.get('optionsOnly')==='1'){
    const options=await getCatalogFilterOptions();
    return NextResponse.json(options,{headers:{'Cache-Control':'public, max-age=0, s-maxage=600, stale-while-revalidate=3600'}});
  }
  const params=shopCatalogParams(Object.fromEntries(url.searchParams));
  const offset=Math.max(0,Math.min(1000,Number(url.searchParams.get('offset'))||0));
  const querySize=params.q?24:PAGE_SIZE+1;
  const rows=await getShopProducts(params.where,params.orderBy,querySize,Boolean(params.q),offset);
  let candidates=params.filter==='sale'?rows.filter(isOnSale):rows;
  if(params.q)candidates=candidates.map(product=>({product,score:scoreProduct(product,params.q)})).filter(item=>item.score>=18).sort((a,b)=>b.score-a.score).map(item=>item.product);
  const products=candidates.slice(0,PAGE_SIZE).map(toPublicProductCard);
  return NextResponse.json({products,hasMore:rows.length>=querySize,nextOffset:offset+querySize},{headers:{'Cache-Control':'public, max-age=0, s-maxage=60, stale-while-revalidate=300'}});
}
