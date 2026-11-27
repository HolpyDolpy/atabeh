import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cssMatrix3dForQuad, imagePointToStage, stagePointToImage } from '../lib/roomPreviewGeometry.js';
import { isSupportedRoomPhoto, ROOM_IMAGE_MAX_EDGE, ROOM_IMAGE_LOW_MEMORY_MAX_EDGE } from '../lib/roomPhoto.js';

test('room photo acceptance includes browser images and HEIC/HEIF names', () => {
  assert.equal(isSupportedRoomPhoto({ type: 'image/jpeg', name: 'room.jpg' }), true);
  assert.equal(isSupportedRoomPhoto({ type: '', name: 'room.HEIC' }), true);
  assert.equal(isSupportedRoomPhoto({ type: 'text/plain', name: 'room.txt' }), false);
  assert.equal(ROOM_IMAGE_MAX_EDGE, 1600);
  assert.equal(ROOM_IMAGE_LOW_MEMORY_MAX_EDGE, 1280);
});

test('portrait contain fitting keeps the full image visible and round-trips coordinates', () => {
  const stage = { width: 390, height: 700 };
  const aspect = 4 / 3;
  const topLeft = imagePointToStage({ x: 0, y: 0 }, stage.width, stage.height, aspect, 'contain');
  const bottomRight = imagePointToStage({ x: 1, y: 1 }, stage.width, stage.height, aspect, 'contain');
  assert.ok(Math.abs(topLeft.x) < 1e-9);
  assert.ok(Math.abs(topLeft.y - 203.75) < 1e-9);
  assert.ok(Math.abs(bottomRight.x - 390) < 1e-9);
  assert.ok(Math.abs(bottomRight.y - 496.25) < 1e-9);
  const point = { x: 0.34, y: 0.72 };
  const screen = imagePointToStage(point, stage.width, stage.height, aspect, 'contain');
  const restored = stagePointToImage(screen, stage.width, stage.height, aspect, 'contain');
  assert.ok(Math.abs(restored.x - point.x) < 1e-9);
  assert.ok(Math.abs(restored.y - point.y) < 1e-9);
});

test('preview has a guarded photo error path and bounded save output', () => {
  const source = fs.readFileSync('components/RoomPreviewStudio.js', 'utf8');
  assert.match(source, /downscaleRoomPhoto/);
  assert.ok(source.includes('accept="image/*,.heic,.heif"'));
  assert.match(source, /2048/);
  assert.match(source, /toBlob/);
  assert.match(source, /RoomPreviewErrorBoundary/);
  assert.match(source, /onunhandledrejection/);
  assert.match(source, /data-room-fit/);
  assert.match(source, /object-fit:var\(--room-fit\)/);
  assert.equal(cssMatrix3dForQuad([]), '');
});
