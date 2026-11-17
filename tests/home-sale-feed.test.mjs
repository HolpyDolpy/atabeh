import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHomeFeed } from '../lib/homeFeed.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('home feed interleaves real categories after product groups',()=>{
  const category={id:'c1',slug:'living',name:'غرفة معيشة',image:'/category.webp'};
  const products=Array.from({length:8},(_,index)=>({id:`p${index}`,slug:`p-${index}`,name:`سجادة ${index}`,image:`/p${index}.webp`,basePrice:100,compareAt:null,category,variants:[{id:`v${index}`,size:'2*3',price:100,stock:2,active:true,image:null}]}));
  const feed=buildHomeFeed({products,categories:[category]});
  assert.equal(feed[7].type,'category');
  assert.equal(feed.filter(item=>item.type==='product').length,8);
  assert.ok(feed.every(item=>item.type!=='review'),'review cards stay hidden without review data');
});

test('home feed endpoint is cached and capped to 12 cards per request',()=>{
  const route=read('app/api/home-feed/route.js');
  assert.match(route,/Math\.min\(12/);
  assert.match(route,/s-maxage=300/);
  assert.doesNotMatch(route,/prisma\./);
});

test('sale UI exposes honest prices, filters and cart savings',()=>{
  assert.match(read('components/ProductCard.js'),/وفّر/);
  assert.match(read('app/sale/page.js'),/20–40%/);
  assert.match(read('app/sale/page.js'),/الأكثر توفيراً|topDeal/);
  assert.match(read('components/CartDrawer.js'),/إجمالي التوفير/);
});
