import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseGalleryImages, setGalleryImages } from '../lib/productGallery.js';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('gallery order and required alt metadata round-trip without deleting room metadata',()=>{
  const current=['/old.webp','__ATB_ROOM_PREVIEW__{"image":"/room.webp"}'];
  const next=setGalleryImages(current,[{src:'/second.webp',alt:'الصورة الثانية'},{src:'/first.webp',alt:'الصورة الأولى'}]);
  assert.deepEqual(parseGalleryImages(next),[{src:'/second.webp',alt:'الصورة الثانية'},{src:'/first.webp',alt:'الصورة الأولى'}]);
  assert.ok(next.some(item=>item.startsWith('__ATB_ROOM_PREVIEW__')));
});

test('product content and real reviews have one explicit migration',async()=>{
  const [schema,migration]=await Promise.all([read('prisma/schema.prisma'),read('prisma/migrations/202611170001_product_content_reviews/migration.sql')]);
  assert.match(schema,/subtitle\s+String\?/);
  assert.match(schema,/color\s+String\?/);
  assert.match(schema,/model Review/);
  assert.match(migration,/CREATE TABLE "Review"/);
});

test('reviews are approved before public display and structured data is conditional',async()=>{
  const [cache,product,admin]=await Promise.all([read('lib/reviewCache.js'),read('app/product/[slug]/page.js'),read('app/admin/reviews/page.js')]);
  assert.match(cache,/where:\{approved:true/);
  assert.match(product,/reviews\.length\?/);
  assert.match(product,/AggregateRating/);
  assert.match(admin,/الموافقة والإظهار/);
});

test('custom-size WhatsApp message contains product, link and selected size',async()=>{
  const product=await read('components/ProductConfigurator.js');
  assert.match(product,/حسب الطلب عبر واتساب/);
  assert.match(product,/product\.name/);
  assert.match(product,/customSize:selectedSize/);
  assert.match(product,/atabeh\.ps\/product/);
});
