import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('public catalog routes use five-minute revalidation and shared catalog tags',async()=>{
  const [home,shop,product,sitemap,catalog]=await Promise.all(['app/page.js','app/shop/page.js','app/product/[slug]/page.js','app/sitemap.js','lib/catalogCache.js'].map(read));
  for(const source of [home,shop,product,sitemap])assert.match(source,/revalidate\s*=\s*300/);
  assert.match(catalog,/tags:\['catalog'\]/);
  assert.match(catalog,/prisma\.product\.count/);
  assert.doesNotMatch(catalog,/take:2000/);
});

test('Cloudflare uses Cache API backed regional ISR and one isolate client',async()=>{
  const [config,db,wrangler]=await Promise.all(['open-next.config.ts','lib/db.js','wrangler.jsonc'].map(read));
  assert.match(config,/withRegionalCache/);
  assert.match(config,/defaultLongLivedTtlSec:300/);
  assert.match(wrangler,/NEXT_INC_CACHE_R2_BUCKET/);
  assert.match(db,/isolateClient/);
  assert.doesNotMatch(db,/clientsByRequest/);
});

test('heavy room preview code is split out of the initial product bundle',async()=>{
  const source=await read('components/ProductConfigurator.js');
  assert.match(source,/dynamic\(\(\)\s*=>\s*import\(["']\.\/RoomPreviewStudio["']\)/);
  assert.doesNotMatch(source,/import RoomPreviewStudio from/);
});

test('route timing and catalog invalidation cover all required paths',async()=>{
  const sources=await Promise.all(['app/page.js','app/shop/page.js','app/product/[slug]/page.js','app/api/checkout/route.js','app/api/auth/login/route.js'].map(read));
  for(const source of sources)assert.match(source,/beginRouteTiming/);
  const invalidation=await read('lib/cacheInvalidation.js');
  for(const path of ["'/'","'/shop'","'/sale'","'/sitemap.xml'"])assert.match(invalidation,new RegExp(`revalidatePath\\(${path.replace('/','\\/')}`));
});
