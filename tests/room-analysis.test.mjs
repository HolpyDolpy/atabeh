import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estimateRoomGeometry, ROOM_ANALYSIS_MAX_EDGE } from '../lib/roomAnalysis.js';

function image(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const color = paint(x, y);
    const index = (y * width + x) * 4;
    data[index] = color[0];
    data[index + 1] = color[1];
    data[index + 2] = color[2];
    data[index + 3] = 255;
  }
  return data;
}

test('room analysis is bounded and returns floor, occluder and lighting data', () => {
  const width = 96;
  const height = 64;
  const data = image(width, height, (x, y) => {
    if (y < 34) return [198, 190, 177];
    if (x > 48 && x < 80 && y > 36 && y < 53) return [95, 65, 47];
    const value = 150 + Math.round((y - 34) * 1.5) + (x % 4);
    return [value, value - 8, value - 18];
  });
  const result = estimateRoomGeometry({ data, width, height });
  assert.equal(ROOM_ANALYSIS_MAX_EDGE, 640);
  assert.equal(result.floorCorners.length, 4);
  assert.equal(result.floorMask.length, 4);
  assert.equal(result.foregroundAlpha.length, width * height);
  assert.equal(result.depthMap.length, width * height);
  assert.ok(result.depthMap.some((value) => value > 0));
  assert.ok(result.floorCorners[0].y >= 0.42 && result.floorCorners[0].y <= 0.7);
  assert.ok(result.lighting && Number.isFinite(result.lighting.exposure));
  assert.ok(result.stats.floorFraction > 0);
});

test('flat or unusable photos receive low confidence for safe manual fallback', () => {
  const width = 80;
  const height = 60;
  const data = image(width, height, () => [8, 8, 8]);
  const result = estimateRoomGeometry({ data, width, height });
  assert.ok(result.confidence < 0.5);
});

test('a flat bright wall is not mistaken for a floor', () => {
  const width = 80;
  const height = 60;
  const data = image(width, height, () => [189, 184, 176]);
  const result = estimateRoomGeometry({ data, width, height });
  assert.ok(result.confidence < 0.5);
});

test('soft shadows stay floor while a thin leg remains an occluder', () => {
  const width = 120;
  const height = 80;
  const data = image(width, height, (x, y) => {
    if (y < 40) return [198, 190, 177];
    const shadow = x > 18 && x < 100 && y > 50 && y < 68;
    const leg = x >= 68 && x <= 70 && y > 42 && y < 70;
    if (leg) return [45, 38, 32];
    if (shadow) return [132, 124, 116];
    return [164 + (x % 3), 156 + (x % 3), 148 + (x % 3)];
  });
  const result = estimateRoomGeometry({ data, width, height });
  const shadowAlpha = result.foregroundAlpha[60 * width + 30];
  const legAlpha = result.foregroundAlpha[58 * width + 69];
  assert.ok(shadowAlpha < legAlpha);
  assert.ok(legAlpha > 0);
});

test('the hard-case fixture set covers twenty occlusion situations', () => {
  const manifest = JSON.parse(fs.readFileSync('tests/room-hard/manifest.json', 'utf8'));
  assert.ok(manifest.cases.length >= 20);
  assert.ok(manifest.cases.every((item) => item.positions.length === 3));
});
