import test from 'node:test';
import assert from 'node:assert/strict';
import { serveRequestFastPath } from '../workers/requestFastPaths.mjs';

function setup(contentType = 'image/webp') {
  const data = Uint8Array.from([82, 73, 70, 70, 1, 2, 3, 4]);
  const responses = new Map();
  const writes = [];
  let reads = 0;

  globalThis.caches = {
    default: {
      async match(key) { return responses.get(key.url)?.clone() || null; },
      async put(key, response) { responses.set(key.url, response.clone()); }
    }
  };

  const env = {
    PRODUCT_MEDIA: {
      async get() {
        reads++;
        return {
          size: data.byteLength,
          httpEtag: '"test-etag"',
          writeHttpMetadata(headers) {
            headers.set('content-type', contentType);
            headers.set('cache-control', 'public, max-age=31536000, immutable');
          },
          body: new Blob([data]).stream()
        };
      }
    }
  };
  const ctx = { waitUntil(promise) { writes.push(promise); } };
  return { env, ctx, writes, readCount: () => reads };
}

test('caches repeated public carpet-image GET requests without a second R2 read', async () => {
  const { env, ctx, writes, readCount } = setup();
  const url = 'https://atabeh.ps/api/media/r2/images/product-123.webp';
  const first = await serveRequestFastPath(new Request(url), env, ctx);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('content-type'), 'image/webp');
  await first.arrayBuffer();
  await Promise.all(writes);
  assert.equal(readCount(), 1);

  const second = await serveRequestFastPath(new Request(url), env, ctx);
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('x-atabeh-media-cache'), 'HIT');
  await second.arrayBuffer();
  assert.equal(readCount(), 1);
});

test('never caches video responses', async () => {
  const { env, ctx, writes, readCount } = setup('video/mp4');
  const url = 'https://atabeh.ps/api/media/r2/homepage/hero-video.mp4';
  for (let i = 0; i < 2; i++) {
    const response = await serveRequestFastPath(new Request(url), env, ctx);
    assert.equal(response.status, 200);
    await response.arrayBuffer();
  }
  await Promise.all(writes);
  assert.equal(readCount(), 2);
});

test('does not serve cached image for conditional or range requests', async () => {
  const { env, ctx, writes, readCount } = setup();
  const url = 'https://atabeh.ps/api/media/r2/images/product-123.webp';
  const first = await serveRequestFastPath(new Request(url), env, ctx);
  await first.arrayBuffer();
  await Promise.all(writes);
  const ranged = await serveRequestFastPath(new Request(url, { headers: { range: 'bytes=0-3' } }), env, ctx);
  await ranged.arrayBuffer();
  assert.equal(readCount(), 2);
});

test('anonymous session response stays private and no-store', async () => {
  const { env, ctx, writes, readCount } = setup();
  const response = await serveRequestFastPath(new Request('https://atabeh.ps/api/auth/session'), env, ctx);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.equal(readCount(), 0);
  assert.equal(writes.length, 0);
});
