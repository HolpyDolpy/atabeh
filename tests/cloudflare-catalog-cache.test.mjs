import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogDurableKey } from '../cloudflare-worker.mjs';

const root='https://atabeh-store-staging.atabeh-royal-carpet-store.workers.dev';

test('catalog durable cache keys stay bounded and release-stable',()=>{
  const request=new Request(`${root}/api/catalog?offset=0&q=%D8%B3%D8%AC%D8%A7%D8%AF&tailcheck=ignored`);
  const key=catalogDurableKey(request,{CF_VERSION_METADATA:{id:'release/abc'}});
  assert.match(key,/^catalog-api\/v1\//);
  assert.match(key,/offset=0/);
  assert.match(key,/q=%D8%B3%D8%AC%D8%A7%D8%AF/);
  assert.doesNotMatch(key,/tailcheck/);
});

test('private and mutating catalog requests never receive a durable key',()=>{
  assert.equal(catalogDurableKey(new Request(`${root}/api/catalog`,{method:'POST'}),{}),'');
  assert.equal(catalogDurableKey(new Request(`${root}/api/catalog`,{headers:{authorization:'Bearer test'}}),{}),'');
  assert.equal(catalogDurableKey(new Request(`${root}/api/catalog?offset=0`),{}),'catalog-api/v1/offset=0.json');
});
