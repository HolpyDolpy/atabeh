import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('state-changing requests require a same-origin Origin or Referer', () => {
  const source = read('lib/security.js');
  assert.match(source, /const expected = new URL\(request\.url\)\.origin/);
  assert.match(source, /const candidate = origin \|\| referer/);
  assert.match(source, /if \(!candidate\) throw new Error\('Missing origin'\)/);
  assert.match(source, /cf-connecting-ip/);
});

test('health probes do not expose provider or query details', () => {
  for (const path of [
    'app/api/health/database/route.js',
    'app/api/health/hyperdrive/route.js',
    'app/api/health/hyperdrive-orm/route.js'
  ]) {
    const source = read(path);
    assert.doesNotMatch(source, /provider|backend|catalogReadable|ordersReadable|reason:/i, path);
  }
});

test('admin media mutations use the shared CSRF/origin guard', () => {
  for (const path of [
    'app/api/admin/media/migrate/route.js',
    'app/api/admin/upload/r2/route.js'
  ]) {
    const source = read(path);
    assert.match(source, /sameOriginOrThrow/, path);
    assert.ok(source.indexOf('try{sameOriginOrThrow') < source.indexOf('if(!await requireAdmin'), path);
  }
});

test('seed never creates a default password or resets an existing password', () => {
  const source = read('prisma/seed.js');
  assert.doesNotMatch(source, /admin@example\.com/);
  assert.doesNotMatch(source, /const adminPassword = process\.env\.ADMIN_PASSWORD \|\|/);
  assert.match(source, /process\.env\.ADMIN_PASSWORD/);
  assert.doesNotMatch(source, /update:\s*\{\s*passwordHash/);
});

test('production security headers do not permit eval and cover Worker fast paths', () => {
  assert.doesNotMatch(read('next.config.mjs'), /unsafe-eval/);
  assert.match(read('next.config.mjs'), /Strict-Transport-Security/);
  assert.match(read('cloudflare-worker.mjs'), /enforceSecurityHeaders/);
});
