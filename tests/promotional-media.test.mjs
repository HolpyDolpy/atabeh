import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedPromotionalMedia } from '../lib/disallowedMedia.js';

test('known offer artwork is blocked wherever its URL is stored', () => {
  for (const value of [
    '/images/hero.webp',
    'https://cdn.example.test/assets/rug-2.png?version=3',
    '/videos/hero-loop-mobile.mp4',
  ]) {
    assert.equal(isBlockedPromotionalMedia(value), true, value);
  }
});

test('clean room and standalone rug media remain allowed', () => {
  for (const value of ['/images/room-living.webp', '/images/room-rug-preview.webp', 'https://images.unsplash.com/photo-rug']) {
    assert.equal(isBlockedPromotionalMedia(value), false, value);
  }
});
