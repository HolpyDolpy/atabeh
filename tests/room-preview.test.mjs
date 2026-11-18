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

test('room preview restores the historical 3D controls and keeps the selected size visible', () => {
  assert.deepEqual(parseCarpetSizeMeters('2*2.80'), { width: 2, length: 2.8, area: 5.6 });
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /room-studio-actions-left/);
  assert.match(studio, /room-studio-quiet/);
  assert.doesNotMatch(studio, /threeMode|الوضع المسطح|>2D</);
  assert.match(studio, /room-studio-3d-unavailable/);
  assert.match(studio, /aria-modal="true"/);
  assert.match(studio, /variantImage/);
  assert.match(studio, /rugDimensions/);
  assert.match(studio, /previewSizes/);
  assert.match(studio, /bodyStyle\.position = 'fixed'/);
  assert.match(studio, /documentStyle\.overflow = 'hidden'/);
});

test('the lazy 3D scene uses the selected rug image with physical room controls', () => {
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  assert.doesNotMatch(scene, /GLTFLoader/);
  assert.doesNotMatch(scene, /rug-template\.glb/);
  assert.match(scene, /new THREE\.WebGLRenderer/);
  assert.match(scene, /new THREE\.BoxGeometry/);
  assert.match(scene, /new THREE\.Plane\(new THREE\.Vector3\(0, 1, 0\), 0\)/);
  assert.match(scene, /dragRef\.current = \{ x: group\.position\.x, z: group\.position\.z/);
  assert.doesNotMatch(scene, /dragRef\.current = \{ x: group\.position\.x, y:/);
  assert.match(scene, /sceneRef\.current\.background/);
  assert.match(scene, /materials\[2\]\.bumpMap/);
  assert.match(scene, /room-studio-3d-controls/);
  assert.match(scene, /زاوية النظر/);
  assert.match(scene, /toDataURL/);
  assert.match(scene, /bumpMap/);
  assert.match(scene, /requestAnimationFrame/);
  assert.match(scene, /GROUND_Y/);
  assert.match(scene, /constrainToFloor/);
  assert.match(scene, /room-studio-rotation-guide/);
  assert.doesNotMatch(scene, /onWheel|addEventListener\('wheel'/);
});
