import test,{beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {publicPageTtl,servePublicPage} from '../workers/publicEdgeCache.mjs';

const root='https://atabeh-store-staging.atabeh-royal-carpet-store.workers.dev';
const page=(path='/')=>new Request(root+path,{headers:{accept:'text/html'}});
let entries,tasks;
beforeEach(()=>{
  entries=new Map();tasks=[];
  globalThis.caches={default:{
    async match(key){return entries.has(key.url)?entries.get(key.url).clone():undefined},
    async put(key,value){entries.set(key.url,value.clone())}
  }};
});
afterEach(()=>{delete globalThis.caches});
const ctx={waitUntil(p){tasks.push(p)}};
const html=value=>new Response('<html>'+value+'</html>',{headers:{'content-type':'text/html'}});

test('anonymous homepage is rendered only once for repeated same-region requests',async()=>{
  let renders=0;
  const render=async()=>html('product #'+ ++renders);
  await servePublicPage(page('/'),{},ctx,render);
  await Promise.all(tasks);
  const second=await servePublicPage(page('/'),{},ctx,render);
  assert.equal(renders,1);
  assert.equal(second.headers.get('x-atabeh-edge-cache'),'HIT');
});
test('shop query arguments are distinct cache keys',async()=>{
  let renders=0;
  const render=async()=>html(String(++renders));
  await servePublicPage(page('/shop?category=red'),{},ctx,render);
  await Promise.all(tasks);
  await servePublicPage(page('/shop?category=blue'),{},ctx,render);
  await Promise.all(tasks);
  await servePublicPage(page('/shop?category=red'),{},ctx,render);
  assert.equal(renders,2);
});
test('private, admin, API, logged-in, POST and Next RSC traffic bypasses cache',()=>{
  assert.equal(publicPageTtl(page('/admin')),0);
  assert.equal(publicPageTtl(page('/account')),0);
  assert.equal(publicPageTtl(page('/cart')),0);
  assert.equal(publicPageTtl(page('/checkout')),0);
  assert.equal(publicPageTtl(page('/api/auth/session')),0);
  assert.equal(publicPageTtl(page('/shop?auth=token')),0);
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',cookie:'atabeh_session=123'}})),0);
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',RSC:'1'}})),0);
  assert.equal(publicPageTtl(new Request(root+'/',{method:'POST',headers:{accept:'text/html'}})),0);
});
test('never cache failed responses, cookies, or explicitly private HTML',async()=>{
  for(const response of [
    new Response('bad',{status:503,headers:{'content-type':'text/html'}}),
    new Response('private',{headers:{'content-type':'text/html','cache-control':'private, no-store'}}),
    new Response('cookie',{headers:{'content-type':'text/html','set-cookie':'session=abc'}}),
    new Response('{}',{headers:{'content-type':'application/json'}})
  ]){
    entries.clear();
    await servePublicPage(page('/'),{},ctx,async()=>response.clone());
    assert.equal(entries.size,0);
  }
});
test('public cache rules exclude unknown paths and unsafe product keys',()=>{
  assert.equal(publicPageTtl(page('/product/afghani')),30);
  assert.equal(publicPageTtl(page('/product/a/b')),0);
  assert.equal(publicPageTtl(page('/product/%2fslash')),0);
  assert.equal(publicPageTtl(page('/?token=a')),0);
});
