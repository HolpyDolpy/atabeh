import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';

const heroMedia = fs.readFileSync(new URL('../components/HeroMedia.js', import.meta.url), 'utf8');

test('homepage hero does not mount an empty video when no video is configured', () => {
  assert.match(heroMedia, /\{source&&<video/);
  assert.doesNotMatch(heroMedia, /hero-video-play-v29/);
  assert.doesNotMatch(heroMedia, /إيقاف فيديو الواجهة مؤقتاً/);
});
