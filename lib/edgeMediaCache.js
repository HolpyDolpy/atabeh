import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Cache only public image bytes, not dynamic HTML, accounts, orders, or admin APIs.
// The request URL (including the version or unique R2 object key) is the cache key.
const MAX_CACHED_IMAGE_BYTES = 3 * 1024 * 1024;

function isCacheableRequest(request) {
  return request.method === 'GET' &&
    !request.headers.has('range') &&
    !request.headers.has('if-none-match') &&
    !request.headers.has('if-modified-since') &&
    !request.headers.has('authorization');
}

function edgeCache() {
  // Absent in local Node.js dev and some preview environments.
  return globalThis.caches?.default || null;
}

export async function readCachedPublicImage(request) {
  if (!isCacheableRequest(request)) return null;
  try {
    const cache = edgeCache();
    if (!cache) return null;
    return await cache.match(new Request(request.url, { method: 'GET' }));
  } catch {
    // Missing edge cache is a performance miss, never a storefront outage.
    return null;
  }
}

export async function cachePublicImage(request, response) {
  if (!isCacheableRequest(request) || !response || response.status !== 200) return response;
  if (!/^image\/(?:avif|jpeg|png|webp|gif)(?:;|$)/i.test(response.headers.get('content-type') || '')) return response;
  const length = Number(response.headers.get('content-length'));
  if (!Number.isFinite(length) || length <= 0 || length > MAX_CACHED_IMAGE_BYTES) return response;
  if (response.headers.has('set-cookie') || /(?:private|no-store)/i.test(response.headers.get('cache-control') || '')) return response;

  try {
    const cache = edgeCache();
    if (!cache) return response;
    const { ctx } = await getCloudflareContext({ async: true });
    if (typeof ctx?.waitUntil === 'function') {
      // Do not delay delivery while the cache is populated.
      ctx.waitUntil(cache.put(new Request(request.url, { method: 'GET' }), response.clone()).catch(() => {}));
    }
  } catch {
    // CDN cache errors must never break product images.
  }
  return response;
}
