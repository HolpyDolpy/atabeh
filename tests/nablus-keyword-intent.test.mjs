import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('home search title retains independent Manar name while targeting rugs in Nablus', () => {
  const seo = read('lib/seo.js');
  const homepage = read('app/page.js');
  assert.match(seo, /SITE_TITLE = 'سجاد نابلس/);
  assert.match(seo, /Manar Al Atabeh Carpets/);
  assert.match(seo, /محلات سجاد في نابلس/);
  assert.match(homepage, /محلات سجاد وموكيت في نابلس/);
  assert.match(homepage, /href="\/carpets-nablus"/);
});

test('Nablus showroom landing answers actual local customer searches', () => {
  const content = read('app/carpets-nablus/page.js');
  assert.match(content, /محلات سجاد في نابلس/);
  assert.match(content, /معرض سجاد وموكيت/);
  assert.match(content, /هل يمكن مقارنة أسعار السجاد قبل زيارة المعرض/);
  assert.match(content, /STORE_BRANCHES\.map/);
  assert.match(content, /canonical: '\/carpets-nablus'/);
  assert.doesNotMatch(content, /صرّة|صرة/);
});

test('shop and each location link actual storefronts and carry useful local terms', () => {
  const shop = read('app/shop/page.js');
  const locations = read('app/locations/[branch]/page.js');
  assert.match(shop, /سجاد وموكيت في نابلس/);
  assert.match(shop, /href="\/locations\/yafa"/);
  assert.match(shop, /href="\/locations\/granada"/);
  assert.match(locations, /محل سجاد وموكيت في نابلس/);
  assert.match(locations, /getBranch\(id\)/);
  assert.match(locations, /canonical: item\.pagePath/);
});

test('XML sitemap uses a truthful update date only on changed local pages', () => {
  const code=read('app/sitemap.js');
  assert.match(code, /localSearchUpdatedAt = new Date\('2026-11-04T10:00:00.000Z'\)/);
  assert.match(code, /localSearchPaths = new Set/);
  assert.match(code, /STORE_BRANCHES\.map\(branch => branch\.pagePath\)/);
  assert.match(code, /lastModified: localSearchUpdatedAt/);
});

test('Supabase cache is invalidated without changing database activation controls', () => {
  const cache=read('workers/publicEdgeCache.mjs');
  const wrangler=JSON.parse(read('wrangler.jsonc'));
  assert.match(cache, /\? 'v10' : 'v2'/);
  assert.equal(wrangler.vars?.ATABEH_DB_PROVIDER, 'supabase');
  assert.equal(wrangler.vars?.ATABEH_SUPABASE_CUTOVER_APPROVED, '2026-11-02');
  assert.equal(wrangler.hyperdrive?.[0]?.binding, 'HYPERDRIVE');
});
