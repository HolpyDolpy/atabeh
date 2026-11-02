import assert from 'node:assert/strict';

const base = String(process.env.ATABEH_HYPERDRIVE_PREVIEW_URL || '').replace(/\/$/, '');
if (!base.startsWith('https://migration-cloudflare-supabase-preview-v4-atabeh-store-staging.') ||
    base.includes('atabeh.ps')) {
  throw new Error('Refusing to probe any URL other than the isolated Hyperdrive preview.');
}

async function request(path) {
  const response = await fetch(new URL(path, base), {
    method: 'GET',
    redirect: 'manual',
    signal: AbortSignal.timeout(30000),
    headers: { 'user-agent': 'atabeh-hyperdrive-preview-readonly-smoke/1.0' }
  });
  return response;
}
async function check(path, expected=200) {
  const response = await request(path);
  assert.equal(response.status, expected, `${path} HTTP status`);
  console.log('PASS GET',path,expected);
  return response;
}

const db = await check('/api/health/database');
const health = await db.json();
assert.equal(health.ok, true);
const anonymous = await check('/api/auth/session');
assert.equal((await anonymous.json()).authenticated, false);
const admin = await check('/admin', 307);
assert.equal(new URL(admin.headers.get('location'), base).pathname, '/login');
await check('/api/admin/products', 401);

for (const path of ['/', '/login', '/register', '/about', '/shop']) {
  const response = await check(path);
  if (path === '/shop') {
    const html = await response.text();
    const result = html.match(/href=["'](\/product\/[a-zA-Z0-9_-]{1,120})["']/);
    assert.ok(result?.[1], 'Shop must include a public product detail link');
    const item = await check(result[1]);
    assert.match((item.headers.get('content-type')||''), /text\/html/i);
  }
}

console.log('HYPERDRIVE PREVIEW READ-ONLY SMOKE PASS: database, anonymous auth, guarded admin, public store, and product detail.');
