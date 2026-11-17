import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('independent branding does not use generic competing company aliases', () => {
  const seo = read('lib/seo.js');
  assert.match(seo, /Manar Al Atabeh Carpets/);
  assert.match(seo, /منار العتبة للسجاد والموكيت/);
  assert.doesNotMatch(seo, /'Atabeh'\s*\]/);
  assert.doesNotMatch(seo, /'عتبة للسجاد'\s*[,\]]/);
});

test('the independent store has exactly two physical Nablus branches and phones', () => {
  const identity = read('lib/businessIdentity.js');
  assert.match(identity, /id: 'yafa'/);
  assert.match(identity, /id: 'granada'/);
  assert.match(identity, /'\+970599085646'/);
  assert.match(identity, /'\+970594393930'/);
  assert.equal((identity.match(/id: '/g) || []).length, 2);
  assert.doesNotMatch(identity, /صرّة|صرة|Haifa Street|شارع العدل/);
});

test('machine-readable entity map defines one parent and exactly two stores', () => {
  const map = JSON.parse(read('public/entitymap.json'));
  assert.equal(map['@graph'].filter(entity => entity['@type'] === 'Organization').length, 1);
  const stores = map['@graph'].filter(entity => entity['@type'] === 'Store');
  assert.equal(stores.length, 2);
  for (const store of stores) {
    assert.equal(store.parentOrganization['@id'], 'https://atabeh.ps/#organization');
    assert.match(store.address.streetAddress, /شارع/);
    assert.match(store.telephone, /^\+9705/);
  }
});

test('Nablus landing stays crawlable while remaining out of the storefront navigation', () => {
  assert.match(read('app/sitemap.js'), /path: '\/carpets-nablus'/);
  assert.doesNotMatch(read('app/page.js'), /href="\/carpets-nablus"/);
  assert.doesNotMatch(read('components/Footer.js'), /href="\/carpets-nablus"/);
  assert.match(read('app/carpets-nablus/page.js'), /سجاد وموكيت في نابلس/);
});

test('contact details and social links are consistent on all public pages', () => {
  const identity = read('lib/businessIdentity.js');
  const contact = read('app/contact/page.js');
  const info = read('app/business-info/page.js');
  assert.match(identity, /facebook\.com\/manaralatabeh/);
  assert.match(identity, /instagram\.com\/manar_atabeh_company/);
  assert.match(contact, /STORE_BRANCHES\.map/);
  assert.match(info, /STORE_BRANCHES\.map/);
  assert.match(read('app/layout.js'), /STORE_BRANCHES\.map/);
});


test('each of the exactly two storefronts has a canonical crawlable local page', () => {
  const identity = read('lib/businessIdentity.js');
  const page = read('app/locations/[branch]/page.js');
  const sitemap = read('app/sitemap.js');
  const contact = read('app/contact/page.js');
  assert.match(identity, /pagePath: '\/locations\/yafa'/);
  assert.match(identity, /pagePath: '\/locations\/granada'/);
  assert.match(page, /generateStaticParams/);
  assert.match(page, /BreadcrumbList/);
  assert.match(page, /'@type': 'Store'/);
  assert.match(page, /canonical: item\.pagePath/);
  assert.match(page, /if \(!item\) notFound\(\)/);
  assert.match(sitemap, /STORE_BRANCHES\.map/);
  assert.match(contact, /href=\{branch\.pagePath\}/);
  assert.match(read('public/llms.txt'), /https:\/\/atabeh\.ps\/locations\/yafa/);
  const map = JSON.parse(read('public/entitymap.json'));
  const urls = map['@graph'].filter(x => x['@type'] === 'Store').map(x => x.url).sort();
  assert.deepEqual(urls, ['https://atabeh.ps/locations/granada','https://atabeh.ps/locations/yafa']);
});

