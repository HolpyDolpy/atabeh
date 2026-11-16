import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseRoomPreview, setRoomPreview } from '../lib/variantDetails.js';
import { parseCarpetSizeMeters } from '../lib/pricing.js';

test('room preview metadata round-trips without disturbing product gallery entries', () => {
  const gallery = ['https://example.com/product.webp', '__ATB_DETAIL__{"color":"أحمر","pattern":"أصلية","image":"https://example.com/detail.webp"}'];
  const next = setRoomPreview(gallery, '/api/media/r2/images/room-previews/product.webp', 'https://example.com/product.webp');
  assert.deepEqual(parseRoomPreview(next), { image: '/api/media/r2/images/room-previews/product.webp', source: 'https://example.com/product.webp' });
  assert.equal(next[0], gallery[0]);
  assert.equal(next[1], gallery[1]);
  assert.deepEqual(setRoomPreview(next, ''), gallery);
});

test('room preview generation is server-secret driven and the client keeps a safe fallback', () => {
  const source = fs.readFileSync('lib/roomPreview.js', 'utf8');
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(source, /PHOTOROOM_API_KEY/);
  assert.match(source, /sdk\.photoroom\.com\/v1\/segment/);
  assert.match(studio, /roomPreviewImage \|\| '\/images\/room-rug-preview\.webp'/);
  assert.match(studio, /rotateX\(68deg\)/);
});

test('room preview calibration uses real carpet dimensions and room measurements', () => {
  assert.deepEqual(parseCarpetSizeMeters('2*2.80'), { width: 2, length: 2.8, area: 5.6 });
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /roomWidth/);
  assert.match(studio, /roomLength/);
  assert.match(studio, /measurementScale/);
  assert.match(studio, /السجادة الآن/);
});
