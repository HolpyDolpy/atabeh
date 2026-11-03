import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canonicalDomainRedirect } from '../cloudflare-worker.mjs';
import { SITE_NAME, SITE_URL, brandedPageMetadata } from '../lib/seo.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('old HTTP/www Google results redirect permanently to one HTTPS canonical without dropping paths', () => {
  for (const [source, destination] of [
    ['http://atabeh.ps/returns', 'https://atabeh.ps/returns'],
    ['https://www.atabeh.ps/about', 'https://atabeh.ps/about'],
    ['http://www.atabeh.ps/sale?filter=new', 'https://atabeh.ps/sale?filter=new'],
    ['http://atabeh.ps/contact?branch=yafa', 'https://atabeh.ps/contact?branch=yafa']
  ]) {
    const redirect = canonicalDomainRedirect(new Request(source));
    assert.equal(redirect?.status, 301, source);
    assert.equal(redirect.headers.get('location'), destination, source);
  }
  assert.equal(canonicalDomainRedirect(new Request('https://atabeh.ps/returns')), null);
  assert.equal(canonicalDomainRedirect(new Request('https://atabeh-store-staging.example.workers.dev/about')), null);
});

test('rebrand metadata consistently includes exact name, canonical, social preview, and unique page title', () => {
  assert.equal(SITE_NAME, 'Manar Al Atabeh Carpets');
  const meta = brandedPageMetadata({
    title: 'التبديل والإرجاع',
    description: 'التبديل والإرجاع لدى منار العتبة للسجاد والموكيت في نابلس.',
    path: '/returns'
  });
  assert.equal(meta.title.absolute, 'التبديل والإرجاع | Manar Al Atabeh Carpets');
  assert.equal(meta.alternates.canonical, '/returns');
  assert.equal(meta.openGraph.url, SITE_URL + '/returns');
  assert.equal(meta.openGraph.title, meta.title.absolute);
  assert.equal(meta.twitter.title, meta.title.absolute);
  assert.doesNotMatch(JSON.stringify(meta), /Atabeh Royal Carpet/i);
});

test('formerly misbranded Google-indexed URLs all use official Manar metadata', () => {
  for (const route of ['returns','about','sale','shipping','privacy','shop','contact']) {
    const code = read('app/' + route + '/page.js');
    assert.match(code, /brandedPageMetadata\(/);
    assert.match(code, /path: "\//);
    assert.doesNotMatch(code, /Atabeh Royal Carpet|Royal Carpet/);
    assert.doesNotMatch(code, /لدى عتبة|متجر عتبة/);
  }
  assert.match(read('app/sitemap.js'), /rebrandLastModified/);
  assert.match(read('app/sitemap.js'), /new Date\('2026-11-03T06:00:00.000Z'\)/);
});


test('old Royal Carpet icon assets are replaced with branded Manar PNGs', () => {
  const sources = [
    ['public/favicon.png',64],
    ['public/manar-favicon.png',64],
    ['public/icon-192.png',192],
    ['public/icon-512.png',512]
  ];
  const signature = Buffer.from([137,80,78,71,13,10,26,10]);
  for (const [path,size] of sources) {
    const buffer = readFileSync(new URL('../' + path, import.meta.url));
    assert.deepEqual(buffer.subarray(0,8), signature, path);
    assert.equal(buffer.readUInt32BE(16), size, path);
    assert.equal(buffer.readUInt32BE(20), size, path);
  }
  const layout=read('app/layout.js');
  const manifest=read('app/manifest.js');
  assert.match(layout, /\/manar-favicon\.png/);
  assert.doesNotMatch(layout, /\/favicon\.png\?v=2/);
  assert.match(manifest, /\/icon-192\.png\?v=3/);
  assert.match(manifest, /\/icon-512\.png\?v=3/);
});
