import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseRoomPreview, setRoomPreview } from '../lib/variantDetails.js';
import { parseCarpetSizeMeters } from '../lib/pricing.js';
import { getRoomPreviewImage } from '../lib/roomPreviewShared.js';

test('room preview metadata round-trips without disturbing product gallery entries', () => {
  const gallery = ['https://example.com/product.webp', '__ATB_DETAIL__{"color":"أحمر","pattern":"أصلية","image":"https://example.com/detail.webp"}'];
  const next = setRoomPreview(gallery, '/api/media/r2/images/room-previews/product.webp', 'https://example.com/product.webp');
  assert.deepEqual(parseRoomPreview(next), { image: '/api/media/r2/images/room-previews/product.webp', source: 'https://example.com/product.webp' });
  assert.equal(next[0], gallery[0]);
  assert.equal(next[1], gallery[1]);
  assert.deepEqual(setRoomPreview(next, ''), gallery);
});

test('room preview generation is server-secret driven and the client uses the selected product asset', () => {
  const source = fs.readFileSync('lib/roomPreview.js', 'utf8');
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(source, /PHOTOROOM_API_KEY/);
  assert.match(source, /sdk\.photoroom\.com\/v1\/segment/);
  assert.match(studio, /getRoomPreviewImage/);
  assert.match(studio, /dynamic\(\(\) => import\('\.\/RoomPreview3D'\)/);
  assert.doesNotMatch(studio, /room-rug-preview\.webp/);
});

test('room preview does not invent a fixed image and prefers PhotoRoom output', () => {
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '/api/media/r2/images/room-previews/a.webp', productImage: '/images/product.webp' }), '/api/media/r2/images/room-previews/a.webp');
  assert.equal(getRoomPreviewImage({ variantImage: '/api/media/r2/images/variants/red.webp', roomPreviewImage: '/api/media/r2/images/room-previews/a.webp', productImage: '/images/product.webp' }), '/api/media/r2/images/variants/red.webp');
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '', productImage: '/images/product.webp' }), '/images/product.webp');
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '', productImage: '' }), '');
});

test('room preview calibration uses real carpet dimensions and room measurements', () => {
  assert.deepEqual(parseCarpetSizeMeters('2*2.80'), { width: 2, length: 2.8, area: 5.6 });
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /roomWidth/);
  assert.match(studio, /roomLength/);
  assert.match(studio, /measurementScale/);
  assert.match(studio, /السجادة الآن/);
});

test('the lazy 3D scene uses the transparent rug template and live material controls', () => {
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  assert.ok(fs.statSync('public/models/rug-template.glb').size > 500);
  assert.match(scene, /GLTFLoader/);
  assert.match(scene, /rug-template\.glb/);
  assert.match(scene, /alphaTest/);
  assert.match(scene, /group\.rotation\.y/);
  assert.match(scene, /trimTransparentImage/);
});
