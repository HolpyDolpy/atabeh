import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseRoomPreview, setRoomPreview } from '../lib/variantDetails.js';
import { parseCarpetSizeMeters } from '../lib/pricing.js';
import { getRoomPreviewImage } from '../lib/roomPreviewShared.js';
import { clampFlatPosition, clampFloorPosition, getFlatPositionBounds, getRotatedFootprint } from '../lib/roomPreviewGeometry.js';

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
  assert.match(studio, /threeMode/);
  assert.match(studio, /aria-modal="true"/);
  assert.match(studio, /variantImage/);
  assert.match(studio, /rugDimensions/);
  assert.match(studio, /previewSizes/);
});

test('the lazy 3D scene uses the selected rug image with physical room controls', () => {
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  assert.doesNotMatch(scene, /GLTFLoader/);
  assert.doesNotMatch(scene, /rug-template\.glb/);
  assert.match(scene, /new THREE\.WebGLRenderer/);
  assert.match(scene, /new THREE\.BoxGeometry/);
  assert.match(scene, /alpha: true/);
  assert.match(scene, /setClearColor\(0x000000, 0\)/);
  assert.doesNotMatch(scene, /backdropRef|scene\.background/);
  assert.match(scene, /room-studio-3d-controls/);
  assert.match(scene, /زاوية النظر/);
  assert.match(scene, /toDataURL/);
  assert.match(scene, /bumpMap/);
  assert.match(scene, /requestAnimationFrame/);
});

test('room preview clamps the rug to the image and floor edges after rotation', () => {
  const bounds = getFlatPositionBounds({ stageWidth: 1000, stageHeight: 600, rugWidth: 500, rugHeight: 250, rotation: 45 });
  const position = clampFlatPosition({ x: 99, y: -20 }, bounds);
  assert.equal(position.x, bounds.maxX);
  assert.equal(position.y, bounds.minY);
  assert.ok(getRotatedFootprint(2, 3, 45).width > 3);

  const floorPosition = clampFloorPosition({ x: 99, z: -99, roomWidth: 4, roomLength: 3, rugWidth: 2, rugLength: 2.9, rotation: 90, inset: .03 });
  assert.ok(Math.abs(floorPosition.x) <= 0.52);
  assert.ok(floorPosition.z >= -0.47);
});

test('room preview uses a real floor rotation instead of a skewing CSS perspective transform', () => {
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  assert.doesNotMatch(studio, /perspective\(1200px\)/);
  assert.match(studio, /room-studio-rug-rotate-actions/);
  assert.match(scene, /clampFloorPosition/);
  assert.match(scene, /group\.rotation\.set\(0, \(rotation \* Math\.PI\) \/ 180, 0\)/);
  assert.match(scene, /group\.position\.set\(next\.x, 0, next\.z\)/);
  assert.match(scene, /createGroundedBox/);
  assert.match(scene, /new THREE\.PlaneGeometry\(2, 2\.9\)/);
  assert.match(scene, /rug\.rotation\.x = -Math\.PI \/ 2/);
  assert.match(studio, /return \{ \.\.\.bounds, minY: floorY, maxY: floorY \}/);
  assert.match(studio, /y: floorY/);
});

test('room preview clips the 3D overlay to the calibrated floor edge', () => {
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  const css = fs.readFileSync('app/clean-storefront.css', 'utf8');
  assert.match(studio, /floorTop/);
  assert.match(studio, /backgroundSize: 'cover'/);
  assert.match(css, /clip-path:polygon\(0 var\(--room-floor-top/);
});

test('room preview uses one aligned room image for the transparent 3D export', () => {
  const scene = fs.readFileSync('components/RoomPreview3D.js', 'utf8');
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(scene, /drawCover\(context, room/);
  assert.match(scene, /async toDataURL/);
  assert.match(studio, /await room3dRef\.current\?\.toDataURL/);
  assert.match(studio, /room3dRef\.current\?\.reset/);
});
