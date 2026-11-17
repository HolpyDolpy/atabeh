import test from 'node:test';
import assert from 'node:assert/strict';
import { enforceCustomerNoindex } from '../cloudflare-worker.mjs';
import { readFileSync } from 'node:fs';

test('Worker forces noindex on customer-only canonical pages regardless of cached HTML',async()=>{
  const paths=['/login','/account','/cart','/checkout','/register','/logout','/verify-email','/forgot-password','/reset-password'];
  for(const path of paths){
    const req=new Request('https://atabeh.ps'+path);
    const cached=new Response('<html><head><meta name="robots" content="index"></head></html>',{status:200,headers:{'content-type':'text/html'}});
    const response=enforceCustomerNoindex(req,cached);
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow',path);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store',path);
    assert.equal(response.status,200);
    assert.ok((await response.text()).includes('robots'),path);
  }
});
test('SEO response wrapper does not affect products or static assets and keeps mutations private',()=>{
  for(const path of ['/','/shop','/product/carpet','/images/logo.webp','/api/media/r2/image.webp']){
    const response=new Response('ok');
    const decorated=enforceCustomerNoindex(new Request('https://atabeh.ps'+path),response);
    assert.equal(decorated,response,path);
  }
  const post=new Request('https://atabeh.ps/login',{method:'POST',body:'x'});
  const resp=new Response('ok');
  const decorated=enforceCustomerNoindex(post,resp);
  assert.notEqual(decorated,resp);
  assert.equal(decorated.headers.get('Cache-Control'),'private, no-store');
});
test('Supabase cache revision changed to evict all old legacy-index HTML',()=>{
  const code=readFileSync(new URL('../workers/publicEdgeCache.mjs',import.meta.url),'utf8');
  assert.match(code,/\? 'v11' : 'v3'/);
});
