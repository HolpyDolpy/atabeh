import test from 'node:test';
import assert from 'node:assert/strict';
import { serveRequestFastPath } from '../workers/requestFastPaths.mjs';

const root = 'https://atabeh.ps';
const freeze = { ATABEH_MIGRATION_FREEZE: 'freeze-2026-11-02' };

test('explicit maintenance freeze rejects checkout and authenticated writes', async () => {
  for (const path of ['/api/checkout','/api/auth/login','/api/admin/products','/admin/products','/checkout','/']) {
    const response = await serveRequestFastPath(new Request(root + path, { method:'POST' }), freeze);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('retry-after'), '120');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
});

test('maintenance freeze does not block public or health reads', async () => {
  const health = await serveRequestFastPath(new Request(root + '/api/health/version'), freeze);
  assert.equal(health.status, 200);
  const shop = await serveRequestFastPath(new Request(root + '/shop'), freeze);
  assert.equal(shop, null);
});

test('freeze never occurs without the exact explicit flag value', async () => {
  for (const env of [{}, {ATABEH_MIGRATION_FREEZE:'1'}, {ATABEH_MIGRATION_FREEZE:'false'}]) {
    const response = await serveRequestFastPath(new Request(root + '/api/checkout', {
      method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({items:[{id:'test'}]})
    }), env);
    assert.equal(response, null);
  }
});
