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
test('shop query arguments reuse the static shell cache key',async()=>{
  let renders=0;
  const renderedUrls=[];
  const render=async(request)=>{renderedUrls.push(request.url);return html(String(++renders))};
  await servePublicPage(page('/shop?category=red'),{},ctx,render);
  await Promise.all(tasks);
  await servePublicPage(page('/shop?category=blue'),{},ctx,render);
  await Promise.all(tasks);
  await servePublicPage(page('/shop?category=red'),{},ctx,render);
  assert.equal(renders,1);
  assert.deepEqual(renderedUrls,[root+'/shop']);
});
test('admin, customer flows, API, POST and Next RSC traffic bypass cache',()=>{
  assert.equal(publicPageTtl(page('/admin')),0);
  for (const path of ['/account','/cart','/checkout','/login','/register','/verify-email','/logout']) {
    assert.equal(publicPageTtl(page(path)),0);
  }
  assert.equal(publicPageTtl(page('/about')),300);
  assert.equal(publicPageTtl(page('/api/auth/session')),0);
  assert.equal(publicPageTtl(page('/shop?auth=token')),0);
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',cookie:'atabeh_session=123'}})),0);
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',RSC:'1'}})),0);
  assert.equal(publicPageTtl(new Request(root+'/',{method:'POST',headers:{accept:'text/html'}})),0);
});
test('public homepage cache ignores only non-session browser cookies',()=>{
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',cookie:'cf_clearance=ok; atabeh_locale=ar'}})),45);
  assert.equal(publicPageTtl(new Request(root+'/',{headers:{accept:'text/html',cookie:'atabeh_session=private'}})),0);
});
test('never cache failed responses, cookies, or non-HTML responses',async()=>{
  for(const response of [
    new Response('bad',{status:503,headers:{'content-type':'text/html'}}),
    new Response('cookie',{headers:{'content-type':'text/html','set-cookie':'session=abc'}}),
    new Response('{}',{headers:{'content-type':'application/json'}})
  ]){
    entries.clear();
    await servePublicPage(page('/'),{},ctx,async()=>response.clone());
    assert.equal(entries.size,0);
  }
});
test('normalizes Next dynamic no-store HTML only after anonymous route eligibility',async()=>{
  let renders=0;
  const render=async()=>new Response('<html>shop</html>',{
    headers:{'content-type':'text/html','cache-control':'private, no-cache, no-store, max-age=0'}
  });
  await servePublicPage(page('/shop'),{},ctx,async()=>{renders++;return render()});
  await Promise.all(tasks);
  const second=await servePublicPage(page('/shop'),{},ctx,async()=>{renders++;return render()});
  assert.equal(renders,1);
  assert.equal(second.headers.get('x-atabeh-edge-cache'),'HIT');
  assert.equal(second.headers.get('cache-control'),'public, max-age=0, s-maxage=30');
});
test('public cache rules exclude unknown paths and unsafe product keys',()=>{
  assert.equal(publicPageTtl(page('/product/afghani')),30);
  assert.equal(publicPageTtl(page('/product/afghani?roomfix=preview')),30);
  assert.equal(publicPageTtl(page('/product/a/b')),0);
  assert.equal(publicPageTtl(page('/product/%2fslash')),0);
  assert.equal(publicPageTtl(page('/?nav=885d15e5')),45);
  assert.equal(publicPageTtl(page('/?token=a')),0);
  assert.equal(publicPageTtl(page('/verify-email?email=private@example.com')),0);
  assert.equal(publicPageTtl(page('/login?verified=1')),0);
});

test('R2 provides a global second-level cache after the regional cache is empty',async()=>{
  const objects=new Map();
  const bucket={
    async get(key){
      const value=objects.get(key);
      if(!value)return null;
      return {
        body:value.body,
        customMetadata:value.customMetadata,
        writeHttpMetadata(headers){headers.set('content-type',value.httpMetadata.contentType)}
      };
    },
    async put(key,body,options){
      objects.set(key,{
        body:new Uint8Array(await new Response(body).arrayBuffer()),
        customMetadata:options.customMetadata,
        httpMetadata:options.httpMetadata
      });
    }
  };
  let renders=0;
  const render=async()=>html('global '+ ++renders);
  await servePublicPage(page('/product/rug-1'),{PRODUCT_MEDIA:bucket},ctx,render);
  await Promise.all(tasks);
  entries.clear();
  tasks=[];
  const second=await servePublicPage(page('/product/rug-1'),{PRODUCT_MEDIA:bucket},ctx,render);
  assert.equal(renders,1);
  assert.equal(second.headers.get('x-atabeh-edge-cache'),'R2');
  assert.match(await second.text(),/global 1/);
});

test('expired R2 HTML is served while a safe refresh runs in the background',async()=>{
  const objects=new Map([['edge-pages/v4/product/rug-stale.html',{
    body:new TextEncoder().encode('<html>safe stale product</html>'),
    customMetadata:{expiresAt:String(Date.now()-1000)},
    httpMetadata:{contentType:'text/html; charset=utf-8'}
  }]]);
  const bucket={
    async get(key){
      const value=objects.get(key);if(!value)return null;
      return {body:value.body,customMetadata:value.customMetadata,
        writeHttpMetadata(headers){headers.set('content-type',value.httpMetadata.contentType)}};
    },
    async put(key,body,options){objects.set(key,{body:new Uint8Array(await new Response(body).arrayBuffer()),customMetadata:options.customMetadata,httpMetadata:options.httpMetadata})}
  };
  let renders=0;
  const response=await servePublicPage(page('/product/rug-stale'),{PRODUCT_MEDIA:bucket},ctx,async()=>html('fresh '+ ++renders));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-atabeh-edge-cache'),'R2');
  assert.equal(response.headers.get('x-atabeh-cache-stale'),'1');
  assert.match(await response.text(),/safe stale product/);
  await Promise.all(tasks);
  assert.equal(renders,1);
  assert.match(new TextDecoder().decode(objects.get('edge-pages/v4/product/rug-stale.html').body),/fresh 1/);
});

test('Supabase activation never serves old-provider regional or R2 cached HTML',async()=>{
  const saved=new Map();
  const bucket={
    async get(key){return null},
    async put(key,body,options){saved.set(key,{bytes:(await new Response(body).arrayBuffer()).byteLength,options})}
  };
  const oldEnv={PRODUCT_MEDIA:bucket};
  const newEnv={
    PRODUCT_MEDIA:bucket,
    ATABEH_DB_PROVIDER:'supabase',
    ATABEH_SUPABASE_CUTOVER_APPROVED:'2026-11-02'
  };
  let rendered=0;
  const render=async()=>html('db '+ ++rendered);
  await servePublicPage(page('/product/rug-1'),oldEnv,ctx,render);
  await Promise.all(tasks);
  tasks=[];
  await servePublicPage(page('/product/rug-1'),newEnv,ctx,render);
  await Promise.all(tasks);
  assert.equal(rendered,2);
  assert.ok(saved.has('edge-pages/v4/product/rug-1.html'));
  assert.ok(saved.has('edge-pages/v16/product/rug-1.html'));
  const second=await servePublicPage(page('/product/rug-1'),newEnv,ctx,render);
  assert.equal(second.headers.get('x-atabeh-edge-cache'),'HIT');
  assert.equal(rendered,2);
});

test('release metadata isolates HTML snapshots from another Next build',async()=>{
  const objects=new Map();
  const bucket={
    async get(key){
      const value=objects.get(key);if(!value)return null;
      return {body:value.body,customMetadata:value.customMetadata,
        writeHttpMetadata(headers){headers.set('content-type','text/html')}};
    },
    async put(key,body,options){objects.set(key,{body:new Uint8Array(await new Response(body).arrayBuffer()),customMetadata:options.customMetadata})}
  };
  const env={PRODUCT_MEDIA:bucket,CF_VERSION_METADATA:{id:'release-abc'}};
  await servePublicPage(page('/'),env,ctx,async()=>html('release'));
  await Promise.all(tasks);
  assert.ok([...objects.keys()].some(key=>key.includes('v4-release-abc')));
});

test('a cold release serves only an asset-compatible snapshot and refreshes it',async()=>{
  const objects=new Map([['edge-pages/v16/product/rug-1.html',{
    body:new TextEncoder().encode('<html><link href="/_next/static/current.css" rel="stylesheet">last safe release</html>'),
    customMetadata:{expiresAt:String(Date.now()+60_000)},
    httpMetadata:{contentType:'text/html; charset=utf-8'}
  }]]);
  const bucket={
    async get(key){
      const value=objects.get(key);if(!value)return null;
      return {body:value.body,customMetadata:value.customMetadata,
        writeHttpMetadata(headers){headers.set('content-type',value.httpMetadata.contentType)}};
    },
    async put(key,body,options){objects.set(key,{body:new Uint8Array(await new Response(body).arrayBuffer()),customMetadata:options.customMetadata,httpMetadata:options.httpMetadata})}
  };
  let renders=0;
  const response=await servePublicPage(page('/product/rug-1'),{
    PRODUCT_MEDIA:bucket,
    ATABEH_DB_PROVIDER:'supabase',
    ATABEH_SUPABASE_CUTOVER_APPROVED:'2026-11-02',
    ASSETS:{fetch:async()=>new Response(null,{status:200})},
    CF_VERSION_METADATA:{id:'release-new'}
  },ctx,async()=>{renders++;return html('fresh')});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-atabeh-cache-fallback'),'legacy');
  assert.match(await response.text(),/last safe release/);
  await Promise.all(tasks);
  assert.equal(renders,1);
  assert.ok(objects.has('edge-pages/v16-release-new/product/rug-1.html'));
});

test('a cold release rejects legacy HTML when its build assets are missing',async()=>{
  const objects=new Map([['edge-pages/v16/shop.html',{
    body:new TextEncoder().encode('<html><link href="/_next/static/missing.css" rel="stylesheet">old shop</html>'),
    customMetadata:{expiresAt:String(Date.now()+60_000)},
    httpMetadata:{contentType:'text/html; charset=utf-8'}
  }]]);
  const bucket={
    async get(key){
      const value=objects.get(key);if(!value)return null;
      return {body:value.body,customMetadata:value.customMetadata,
        writeHttpMetadata(headers){headers.set('content-type',value.httpMetadata.contentType)}};
    },
    async put(){}
  };
  let renders=0;
  const response=await servePublicPage(page('/shop'),{
    PRODUCT_MEDIA:bucket,
    ATABEH_DB_PROVIDER:'supabase',
    ATABEH_SUPABASE_CUTOVER_APPROVED:'2026-11-02',
    ASSETS:{fetch:async()=>new Response('missing',{status:404})},
    CF_VERSION_METADATA:{id:'release-new'}
  },ctx,async()=>{renders++;return html('current shop')});
  assert.equal(renders,1);
  assert.equal(response.headers.get('x-atabeh-cache-fallback'),null);
  assert.match(await response.text(),/current shop/);
});
