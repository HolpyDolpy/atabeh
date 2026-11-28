import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseRoomPreview, setRoomPreview } from '../lib/variantDetails.js';
import { parseCarpetSizeMeters } from '../lib/pricing.js';
import { getRoomPreviewImage } from '../lib/roomPreviewShared.js';
import {
  ROOM_PREVIEW_ROOMS,
  applyHomography,
  clampRugToFloor,
  clampRugToVisibleFloor,
  createFloorProjection,
  projectRugCorners,
  unprojectFloorPoint
} from '../lib/roomPreviewGeometry.js';

test('room preview metadata round-trips without disturbing product gallery entries', () => {
  const gallery = ['https://example.com/product.webp', '__ATB_DETAIL__{"color":"أحمر","pattern":"أصلية","image":"https://example.com/detail.webp"}'];
  const next = setRoomPreview(gallery, '/api/media/r2/images/room-previews/product.webp', 'https://example.com/product.webp');
  assert.deepEqual(parseRoomPreview(next), { image: '/api/media/r2/images/room-previews/product.webp', source: 'https://example.com/product.webp' });
  assert.equal(next[0], gallery[0]);
  assert.equal(next[1], gallery[1]);
  assert.deepEqual(setRoomPreview(next, ''), gallery);
});

test('room preview generation stays server-secret driven and the selected product asset is used', () => {
  const source = fs.readFileSync('lib/roomPreview.js', 'utf8');
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(source, /PHOTOROOM_API_KEY/);
  assert.match(source, /sdk\.photoroom\.com\/v1\/segment/);
  assert.match(studio, /getRoomPreviewImage/);
  assert.doesNotMatch(studio, /RoomPreview3D|threeMode|WebGL|room-rug-preview\.webp/);
});

test('room preview prefers the real selected image and never invents a fixed rug', () => {
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '/api/media/r2/images/room-previews/a.webp', productImage: '/images/product.webp' }), '/api/media/r2/images/room-previews/a.webp');
  assert.equal(getRoomPreviewImage({ variantImage: '/api/media/r2/images/variants/red.webp', roomPreviewImage: '/api/media/r2/images/room-previews/a.webp', productImage: '/images/product.webp' }), '/api/media/r2/images/variants/red.webp');
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '', productImage: '/images/product.webp' }), '/images/product.webp');
  assert.equal(getRoomPreviewImage({ roomPreviewImage: '', productImage: '' }), '');
});

test('each bundled room has a calibrated floor and occlusion mask', () => {
  assert.equal(ROOM_PREVIEW_ROOMS.length, 3);
  for (const room of ROOM_PREVIEW_ROOMS) {
    assert.equal(room.floorCorners.length, 4);
    assert.equal(room.floorMask.length, 4);
    assert.ok(room.horizonY > 0 && room.horizonY < 1);
    assert.ok(room.fov > 0);
    assert.ok(room.cameraHeight > 0);
    assert.ok(room.floorBounds.minZ < room.floorBounds.maxZ);
    assert.match(room.foregroundImage, new RegExp(`/rooms/${room.id}/foreground\\.webp$`));
    const maskPath = `public${room.foregroundImage}`;
    assert.ok(fs.statSync(maskPath).size < 150 * 1024);
  }
});

test('free floor movement keeps a visible grab area without tight footprint clamping', () => {
  const room = ROOM_PREVIEW_ROOMS[0];
  const dimensions = { width: 1.8, length: 2.7 };
  const position = clampRugToVisibleFloor(room, 390, 844, { x: 0, z: 4.5 }, dimensions, 0);
  assert.ok(position.z > room.floorBounds.maxZ, 'the rug can travel beyond the old center clamp');
  const points = projectRugCorners(room, 390, 844, position, dimensions, 0);
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  const visibleWidth = Math.max(0, Math.min(maxX, 390) - Math.max(minX, 0));
  const visibleHeight = Math.max(0, Math.min(maxY, 844) - Math.max(minY, 0));
  assert.ok(visibleWidth >= (maxX - minX) * 0.15);
  assert.ok(visibleHeight >= (maxY - minY) * 0.15);
});

test('floor projection round-trips screen and floor points', () => {
  for (const room of ROOM_PREVIEW_ROOMS) {
    const projection = createFloorProjection(room, 1440, 900);
    const floorPoint = { x: 0.73, y: 3.86 };
    const screenPoint = applyHomography(projection.matrix, floorPoint);
    const restored = unprojectFloorPoint(room, 1440, 900, screenPoint);
    assert.ok(Math.abs(restored.x - floorPoint.x) < 1e-7);
    assert.ok(Math.abs(restored.z - floorPoint.y) < 1e-7);
  }
});

test('rug projection creates floor perspective and gets larger toward the camera', () => {
  const room = ROOM_PREVIEW_ROOMS[0];
  const dimensions = { width: 1.8, length: 2.7 };
  const back = projectRugCorners(room, 1440, 900, { x: 0, z: 2.35 }, dimensions, 0);
  const front = projectRugCorners(room, 1440, 900, { x: 0, z: 4.7 }, dimensions, 0);
  const backWidth = Math.abs(back[1].x - back[0].x);
  const frontWidth = Math.abs(front[3].x - front[2].x);
  assert.ok(frontWidth > backWidth);
  assert.ok(back[0].y < back[3].y);
});

test('clamp keeps every rotated rug footprint inside the floor bounds', () => {
  const room = ROOM_PREVIEW_ROOMS[1];
  const dimensions = parseCarpetSizeMeters('2.8×3.8');
  const position = clampRugToFloor({ x: 99, z: -99 }, dimensions, 37, room.floorBounds);
  assert.ok(position.x <= room.floorBounds.maxX);
  assert.ok(position.z >= room.floorBounds.minZ);
  const corners = projectRugCorners(room, 390, 844, position, dimensions, 37);
  assert.equal(corners.length, 4);
  assert.ok(corners.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));
});

test('room preview mirrors the Manasra room flow while keeping the real floor projection', () => {
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /aria-modal="true"/);
  assert.match(studio, /inert = true/);
  assert.match(studio, /شاهد هذه السجادة في غرفتك/);
  assert.match(studio, /كيف تصوّر غرفتك/);
  assert.match(studio, /تابع على هاتفك/);
  assert.match(studio, /import\('qrcode'\)/);
  assert.doesNotMatch(studio, /api\.qrserver\.com/);
  assert.match(studio, /أو جرّب إحدى غرفنا/);
  assert.match(studio, /اسحب السجادة لتحريكها/);
  assert.match(studio, /ثبّت مستوى الأرضية/);
  assert.match(studio, /cssMatrix3dForQuad/);
  assert.doesNotMatch(studio, /floor-preview-rotation-ring|floor-preview-rotate-handle/);
  assert.match(studio, /floor-preview-zoom-controls/);
  assert.match(studio, /floor-preview-dimension-popover/);
  assert.match(studio, /prefers-reduced-motion/);
  assert.match(studio, /floor-preview-floor-shade/);
  assert.match(studio, /floor-preview-floor-light/);
  assert.match(studio, /floor-preview-foreground/);
  assert.match(studio, /floor-preview-automatic-occlusion/);
  assert.match(studio, /destination-in/);
  assert.match(studio, /customOcclusionCanvasRef/);
  assert.match(studio, /floor-preview-rug-ghost/);
  assert.match(studio, /floor-preview-rug-shadow.*<img/);
  assert.match(studio, /أخفِ السجادة خلف الأثاث/);
  assert.match(studio, /clampRugToVisibleFloor/);
  assert.match(studio, /positionRef/);
  assert.match(studio, /جرّب في غرفتك/);
  assert.match(studio, /width:min\(1120px/);
  assert.match(studio, /MIN_RUG_METERS/);
  assert.match(studio, /MAX_RUG_METERS/);
  assert.match(studio, /تغيير الغرفة/);
  assert.match(studio, /تدوير/);
  assert.match(studio, /إعادة ضبط/);
  assert.match(studio, /حفظ الصورة/);
  assert.match(studio, /مشاركة/);
  assert.match(studio, /مقاس خاص/);
  assert.match(studio, /اطلب عبر واتساب/);
  assert.doesNotMatch(studio, /RoomPreview3D|threeMode|WebGL|room-rug-preview\.webp|الوضع ثلاثي الأبعاد|الوضع المسطح/);
});

test('room preview keeps body movement separate from handle gestures and resets cleanly', () => {
  const studio = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(studio, /data-gesture-mode=\{gestureMode\}/);
  assert.match(studio, /data-rug-rotation=\{rotation\}/);
  assert.match(studio, /changeGestureMode\('move'/);
  assert.match(studio, /changeGestureMode\('rotate'/);
  assert.match(studio, /changeGestureMode\('resize'/);
  assert.match(studio, /changeGestureMode\('pinch'/);
  assert.match(studio, /changeGestureMode\('idle'/);
  assert.match(studio, /onPointerCancel=\{resetGesture\}/);
  assert.match(studio, /onLostPointerCapture=\{resetGesture\}/);
  assert.match(studio, /onBlur=\{resetGesture\}/);
  assert.match(studio, /\.floor-preview-floor-mask\{[^}]*pointer-events:none/);
  assert.match(studio, /\.floor-preview-rug-ghost\{[^}]*z-index:5/);
});
