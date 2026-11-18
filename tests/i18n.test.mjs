import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const ar = JSON.parse(fs.readFileSync(path.join(root, 'messages', 'ar.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(root, 'messages', 'en.json'), 'utf8'));

test('Arabic and English dictionaries keep the same keys', () => {
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
});
