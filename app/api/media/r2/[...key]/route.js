import { getProductMediaStorage } from '../../../../../lib/r2';
import { readCachedPublicImage, cachePublicImage } from '../../../../../lib/edgeMediaCache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mediaKey(params) {
  const segments = Array.isArray(params?.key) ? params.key : [params?.key];
  if (!segments.length || segments.some(s => !s || s === '.' || s === '..' || s.includes('\\'))) return null;
  const key = segments.join('/');
  // Never accidentally expose backup/private objects in the same R2 bucket.
  if (!key.startsWith('images/') && !key.startsWith('homepage/')) return null;
  return key;
}

async function serve(request, context, headOnly = false) {
  const key = mediaKey(await context.params);
  if (!key) return new Response('Not found', { status: 404 });

  const cached = await readCachedPublicImage(request);
  if (cached) return cached;

  try {
    const { bucket } = await getProductMediaStorage();
    const object = headOnly
      ? await bucket.head(key)
      : await bucket.get(key, { onlyIf: request.headers, range: request.headers });

    if (!object) return new Response('Not found', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('x-content-type-options', 'nosniff');
    headers.set('cache-control', headers.get('cache-control') || 'public, max-age=31536000, immutable');

    if (headOnly) {
      headers.set('content-length', String(object.size));
      return new Response(null, { status: 200, headers });
    }

    // R2 returns metadata without a body when HTTP preconditions fail.
    if (!('body' in object)) {
      const notModified = request.headers.has('if-none-match') || request.headers.has('if-modified-since');
      return new Response(null, { status: notModified ? 304 : 412, headers });
    }

    let status = 200;
    if (request.headers.has('range') && object.range) {
      const { offset, length, suffix } = object.range;
      const start = typeof offset === 'number'
        ? offset
        : typeof suffix === 'number' ? Math.max(0, object.size - suffix) : 0;
      const bytesReturned = typeof length === 'number'
        ? length
        : Math.max(0, object.size - start);
      const end = Math.min(object.size - 1, start + bytesReturned - 1);
      if (bytesReturned > 0 && start <= end) {
        headers.set('content-range', `bytes ${start}-${end}/${object.size}`);
        headers.set('content-length', String(end - start + 1));
        status = 206;
      }
    }

    if (status === 200) headers.set('content-length', String(object.size));
    // Stream bytes directly to the browser; do not allocate a large ArrayBuffer.
    return cachePublicImage(request, new Response(object.body, { status, headers }));
  } catch (error) {
    console.error('R2 media request failed:', error?.message || error);
    return new Response('Media temporarily unavailable', { status: 503 });
  }
}

export async function GET(request, context) {
  return serve(request, context);
}

export async function HEAD(request, context) {
  return serve(request, context, true);
}
