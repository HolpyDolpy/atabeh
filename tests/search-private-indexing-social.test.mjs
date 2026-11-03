import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const customerRoutes = ['account','cart','checkout','login','logout','register','verify-email','forgot-password','reset-password'];

test('public crawlers may see noindex for previously indexed customer-only URLs', () => {
  const source=read('app/robots.js');
  assert.match(source,/const privatePaths = \['\/admin', '\/api\/'\]/);
  assert.match(source,/\/api\/media\//);
  for(const path of customerRoutes) {
    assert.doesNotMatch(source,new RegExp("'\\/"+path+"\\/'"));
  }
});

test('all customer-only pages explicitly declare noindex on the server', () => {
  for(const slug of customerRoutes){
    const layout=read('app/'+slug+'/layout.js');
    assert.match(layout,/export const metadata =/);
    assert.match(layout,/index: false/);
    assert.match(layout,/googleBot: \{ index: false/);
    assert.match(layout,/return children/);
  }
});

test('AI discovery uses actual independently verified store video, not made-up video schema', () => {
  const source=read('app/guides/page.js')+'\n'+read('app/carpets-nablus/page.js');
  assert.match(source,/https:\/\/www\.instagram\.com\/manar_atabeh_company\/reel\/DeW3h5Ui0GP\//);
  assert.match(source,/INSTAGRAM_URL/);
  assert.doesNotMatch(source,/VideoObject|uploadDate|ratingValue/);
});

test('private and admin pages stay out of the public XML sitemap', () => {
  const sitemap=read('app/sitemap.js');
  for(const slug of customerRoutes) {
    assert.doesNotMatch(sitemap, new RegExp("path: '/"+slug+"'"));
  }
});
