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

test('room preview keeps selected size visible and uses a focused modal shell', () => {
  assert.deepEqual(parseCarpetSizeMeters('2*2.80'), { width: 2, length: 2.8, area: 5.6 });
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /createPortal/);
  assert.match(studio, /room-studio-reset-menu/);
  assert.match(studio, /aria-modal="true"/);
  assert.match(studio, /document.body.style.overflow/);
  assert.match(studio, /element.inert = true/);
  assert.match(studio, /rugDimensions/);
  assert.match(studio, /previewSizes/);
});

test('the lazy 3D scene uses the selected rug image with transparent pile materials', () => {
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  assert.doesNotMatch(scene, /GLTFLoader/);
  assert.doesNotMatch(scene, /rug-template\.glb/);
  assert.match(scene, /alpha: true/);
  assert.match(scene, /premultipliedAlpha: true/);
  assert.match(scene, /setClearColor\(0x000000, 0\)/);
  assert.match(scene, /alphaTest/);
  assert.match(scene, /group\.rotation\.y/);
  assert.match(scene, /trimTransparentImage/);
  assert.match(scene, /bumpMap/);
  assert.match(scene, /requestAnimationFrame/);
  assert.match(scene, /cameraStateRef = useRef\(\{ zoom: 1, tilt: 58 \}\)/);
  assert.match(scene, /Shift مع السحب لتغيير زاوية النظر/);
  assert.match(scene, /fitDistance/);
});
