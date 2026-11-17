import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('Cloudflare beacon is lazy and the event helper exposes every launch event',async()=>{
  const [component,helper]=await Promise.all([read('components/StoreAnalytics.js'),read('lib/analytics.js')]);
  assert.match(component,/strategy="lazyOnload"/);
  assert.match(component,/static\.cloudflareinsights\.com\/beacon\.min\.js/);
  for(const event of ['add_to_cart','whatsapp_click','checkout_start','order_placed','search','filter_use','room_preview_open','sale_card_click'])assert.match(helper,new RegExp(event));
  assert.match(helper,/zaraz\?\.track/);
});

test('Arabic 404 and error recovery pages offer search and WhatsApp',async()=>{
  const [notFound,error]=await Promise.all([read('app/not-found.js'),read('app/error.js')]);
  for(const source of [notFound,error]){assert.match(source,/action="\/shop"/);assert.match(source,/whatsapp_click/)}
  assert.match(notFound,/هذه الصفحة غير موجودة/);
  assert.match(error,/إعادة المحاولة/);
});

test('launch checklist covers required devices, flows and SEO setup',async()=>{
  const checklist=await read('docs/LAUNCH_CHECKLIST.md');
  for(const term of ['Android','iPhone','360px','Lighthouse','sitemap.xml','robots.txt','canonical','Google Business Profile','Search Console'])assert.match(checklist,new RegExp(term));
});
