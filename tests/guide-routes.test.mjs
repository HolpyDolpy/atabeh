import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { guides, findGuide } from '../lib/carpetGuides.js';

const guidePage = fs.readFileSync(new URL('../app/guides/[slug]/page.js', import.meta.url), 'utf8');

test('every published guide slug resolves through the guide lookup', () => {
  assert.ok(guides.length > 0);
  for (const guide of guides) {
    assert.equal(findGuide(guide.slug)?.slug, guide.slug, `missing guide: ${guide.slug}`);
    assert.match(guide.slug, /^[a-z0-9-]+$/);
  }
});

test('guide route can resolve canonical slugs after a deployment', () => {
  assert.match(guidePage, /generateStaticParams/);
  assert.match(guidePage, /dynamicParams\s*=\s*true/);
  assert.doesNotMatch(guidePage, /dynamicParams\s*=\s*false/);
});
