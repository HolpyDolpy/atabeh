import test from 'node:test';
import assert from 'node:assert/strict';
import { serveRequestFastPath } from '../workers/requestFastPaths.mjs';

const root='https://atabeh-store-staging.atabeh-royal-carpet-store.workers.dev';

test('version health is a cheap deploy-verification endpoint',async()=>{
  const response=await serveRequestFastPath(new Request(root+'/api/health/version'),{
    CF_VERSION_METADATA:{id:'version-1',tag:'staging',timestamp:'2026-10-21T23:00:00Z'}
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-atabeh-fast-path'),'version');
  assert.deepEqual(await response.json(),{
    id:'version-1',tag:'staging',timestamp:'2026-10-21T23:00:00Z'
  });
});

test('anonymous session is answered without Next while signed-in traffic falls through',async()=>{
  const anonymous=await serveRequestFastPath(new Request(root+'/api/auth/session'),{});
  assert.equal(anonymous.status,200);
  assert.equal(anonymous.headers.get('x-atabeh-fast-path'),'anonymous-session');
  assert.deepEqual(await anonymous.json(),{authenticated:false,role:null});
  const signedIn=await serveRequestFastPath(new Request(root+'/api/auth/session',{
    headers:{cookie:'theme=dark; atabeh_session=secret'}
  }),{});
  assert.equal(signedIn,null);
});

test('obviously invalid mutations are rejected before Next and Prisma load',async()=>{
  const login=await serveRequestFastPath(new Request(root+'/api/auth/login',{method:'POST',body:''}),{});
  assert.equal(login.status,400);
  assert.equal(login.headers.get('x-atabeh-fast-path'),'request-validation');
  const register=await serveRequestFastPath(new Request(root+'/api/auth/register',{method:'POST',body:''}),{});
  assert.equal(register.status,400);
  const checkout=await serveRequestFastPath(new Request(root+'/api/checkout',{
    method:'POST',headers:{'content-type':'application/json'},body:'{}'
  }),{});
  assert.equal(checkout.status,400);
  const validShape=await serveRequestFastPath(new Request(root+'/api/checkout',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({items:[{productId:'p'}]})
  }),{});
  assert.equal(validShape,null);
  const crossOrigin=await serveRequestFastPath(new Request(root+'/api/auth/login',{
    method:'POST',headers:{origin:'https://evil.example'},body:''
  }),{});
  assert.equal(crossOrigin.status,403);
});

test('anonymous admin pages and APIs never boot the application runtime',async()=>{
  const page=await serveRequestFastPath(new Request(root+'/admin/products'),{});
  assert.equal(page.status,307);
  assert.equal(page.headers.get('location'),root+'/admin-access');
  assert.equal(page.headers.get('x-atabeh-fast-path'),'anonymous-admin-page');
  const api=await serveRequestFastPath(new Request(root+'/api/admin/products',{
    method:'POST',body:'x'
  }),{});
  assert.equal(api.status,401);
  assert.equal(api.headers.get('x-atabeh-fast-path'),'anonymous-admin-api');
  const signedIn=await serveRequestFastPath(new Request(root+'/admin/products',{
    headers:{cookie:'atabeh_session=secret'}
  }),{});
  assert.equal(signedIn,null);
});

test('R2 media is streamed directly with immutable metadata',async()=>{
  let requested;
  const body=new TextEncoder().encode('image-bytes');
  const bucket={async get(key){
    requested=key;
    return {
      body,size:body.byteLength,httpEtag:'"etag"',
      writeHttpMetadata(headers){headers.set('content-type','image/webp')}
    };
  }};
  const response=await serveRequestFastPath(new Request(root+'/api/media/r2/images/rug.webp'),{
    PRODUCT_MEDIA:bucket
  });
  assert.equal(requested,'images/rug.webp');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-atabeh-fast-path'),'r2-media');
  assert.equal(response.headers.get('cache-control'),'public, max-age=31536000, immutable');
  assert.equal(await response.text(),'image-bytes');
});

test('migrated legacy media bypasses Next and missing media never wakes the database route',async()=>{
  let requested;
  const body=new TextEncoder().encode('legacy-image');
  const hit=await serveRequestFastPath(new Request(root+'/api/media/product/product-id?v=abc-123'),{
    PRODUCT_MEDIA:{async get(key){
      requested=key;
      return {body,size:body.byteLength,httpEtag:'"legacy"',writeHttpMetadata(){}};
    }}
  });
  assert.equal(requested,'images/legacy/product/cHJvZHVjdC1pZA/abc-123');
  assert.equal(hit.status,200);
  assert.equal(hit.headers.get('x-atabeh-fast-path'),'r2-media');
  const miss=await serveRequestFastPath(new Request(root+'/api/media/product/product-id?v=abc-123'),{
    PRODUCT_MEDIA:{async get(){return null}}
  });
  assert.equal(miss.status,404);
  assert.equal(miss.headers.get('x-atabeh-fast-path'),'legacy-media-not-migrated');
});

test('scanner junk and static assets are answered before Next',async()=>{
  const junk=await serveRequestFastPath(new Request(root+'/wp-login.php'),{});
  assert.equal(junk.status,404);
  assert.equal(junk.headers.get('x-atabeh-fast-path'),'junk-path');
  let assetReads=0;
  const asset=await serveRequestFastPath(new Request(root+'/images/logo.webp'),{ASSETS:{async fetch(){assetReads++;return new Response('asset',{headers:{'content-type':'image/webp'}})}}});
  assert.equal(assetReads,1);
  assert.equal(asset.headers.get('x-atabeh-fast-path'),'static-assets');
  assert.equal(asset.headers.get('cache-control'),'public, max-age=31536000, immutable');
});

test('R2 media HEAD and range responses keep expected HTTP semantics',async()=>{
  const metadata={size:10,httpEtag:'"etag"',writeHttpMetadata(){}};
  const bucket={
    async head(){return metadata},
    async get(){return {...metadata,body:new Uint8Array([3,4,5]),range:{offset:3,length:3}}}
  };
  const head=await serveRequestFastPath(new Request(root+'/api/media/r2/images/a.webp',{method:'HEAD'}),{
    PRODUCT_MEDIA:bucket
  });
  assert.equal(head.status,200);
  assert.equal(head.headers.get('content-length'),'10');
  const range=await serveRequestFastPath(new Request(root+'/api/media/r2/images/a.webp',{
    headers:{range:'bytes=3-5'}
  }),{PRODUCT_MEDIA:bucket});
  assert.equal(range.status,206);
  assert.equal(range.headers.get('content-range'),'bytes 3-5/10');
});

test('R2 fast path rejects private and path-traversal keys',async()=>{
  let reads=0;
  const env={PRODUCT_MEDIA:{async get(){reads++;return null}}};
  for(const path of [
    '/api/media/r2/backups/data.json',
    '/api/media/r2/images/%2e%2e/private',
    '/api/media/r2/images/%2Fprivate'
  ]){
    const response=await serveRequestFastPath(new Request(root+path),env);
    assert.equal(response.status,404);
  }
  assert.equal(reads,0);
});
