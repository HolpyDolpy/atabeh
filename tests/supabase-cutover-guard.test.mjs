import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('provider switch is always gated by both flags and consistent with release mode', () => {
  const config = JSON.parse(read('wrangler.jsonc'));
  const provider=config.vars?.ATABEH_DB_PROVIDER;
  const approved=config.vars?.ATABEH_SUPABASE_CUTOVER_APPROVED;
  assert.equal(provider === 'supabase', approved === '2026-11-02');
  if (provider === 'supabase') assert.equal(config.vars?.ATABEH_MIGRATION_FREEZE, 'off');
  assert.equal(config.hyperdrive?.[0]?.binding, 'HYPERDRIVE');
  assert.ok(config.hyperdrive?.[0]?.id);
});

test('both HTTP Prisma ORM and scheduled media copier require two explicit activation flags', () => {
  for (const path of ['lib/db.js','workers/mediaCron.mjs']) {
    const code = read(path);
    assert.match(code, /ATABEH_DB_PROVIDER === 'supabase'/);
    assert.match(code, /ATABEH_SUPABASE_CUTOVER_APPROVED === '2026-11-02'/);
  }
  const db = read('lib/db.js');
  assert.match(db, /SUPABASE_HYPERDRIVE_NOT_BOUND/);
  assert.match(db, /env\.HYPERDRIVE\.connectionString/);
  const cron = read('workers/mediaCron.mjs');
  assert.match(cron, /env\?\.HYPERDRIVE\?\.connectionString/);
});

test('old anonymous page cache namespace is discarded when switching database provider', () => {
  const c=read('workers/publicEdgeCache.mjs');
  assert.match(c, /function pageCacheRevision\(env\)/);
  assert.match(c, /\? 'v15' : 'v4'/);
  assert.match(c, /pageCacheRevision\(env\)/);
});
