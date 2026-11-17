function hasCookie(request, name) {
  const cookie = request.headers.get('cookie') || '';
  return cookie.split(';').some(part => part.trim().startsWith(`${name}=`));
}

function edgeLegacyR2Key(type, id, version) {
  if (!['product','category','variant','gallery','detail','site','showcase'].includes(String(type))) return null;
  if (!/^[a-zA-Z0-9_-]{1,90}$/.test(String(version || ''))) return null;
  const bytes = new TextEncoder().encode(String(id));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const name = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  if (!name || name.length > 240) return null;
  const folder = type === 'site' && String(id) === 'heroVideo' ? 'homepage' : 'images';
  return `${folder}/legacy/${type}/${name}/${version}`;
}

function directMediaKey(pathname) {
  const prefix = '/api/media/r2/';
  if (!pathname.startsWith(prefix)) return null;
  let segments;
  try {
    segments = pathname.slice(prefix.length).split('/').map(decodeURIComponent);
  } catch {
    return null;
  }
  if (!segments.length || segments.some(segment =>
    !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('/'))
  ) return null;
  const key = segments.join('/');
  return key.startsWith('images/') || key.startsWith('homepage/') ? key : null;
}

function legacyMediaKey(url) {
  const match = url.pathname.match(/^\/api\/media\/([^/]+)\/([^/]+)$/);
  if (!match || match[1] === 'r2') return { matched: false, key: null };
  let type;
  let id;
  try {
    type = decodeURIComponent(match[1]);
    id = decodeURIComponent(match[2]);
  } catch {
    return { matched: true, key: null };
  }
  if (url.searchParams.size !== 1 || !url.searchParams.has('v')) return { matched: true, key: null };
  return { matched: true, key: edgeLegacyR2Key(type, id, url.searchParams.get('v')) };
}

function jsonError(message,status=400,fastPath='request-validation'){
  return new Response(JSON.stringify({error:message}),{
    status,
    headers:{
      'cache-control':'private, no-store',
      'content-type':'application/json; charset=utf-8',
      'x-atabeh-fast-path':fastPath,
      'x-content-type-options':'nosniff'
    }
  });
}

const JUNK_PATH_PATTERNS=[
  /^\/(?:wp-admin|wp-login\.php|wordpress|xmlrpc\.php)(?:\/|$)/i,
  /^\/(?:phpmyadmin|pma|cgi-bin|vendor\/phpunit)(?:\/|$)/i,
  /^\/(?:\.env|\.git|\.svn)(?:\/|$)/i,
  /\.(?:php|asp|aspx|cgi)$/i
];

function junkPathResponse(request,url){
  if(request.method!=='GET'&&request.method!=='HEAD')return null;
  if(!JUNK_PATH_PATTERNS.some(pattern=>pattern.test(url.pathname)))return null;
  return new Response(request.method==='HEAD'?null:'Not found',{
    status:404,
    headers:{'cache-control':'public, max-age=86400','content-type':'text/plain; charset=utf-8','x-atabeh-fast-path':'junk-path'}
  });
}

const STATIC_ASSET_PATH=/^(?:\/_next\/static\/|\/images\/|\/videos\/|\/fonts\/)/;
async function staticAssetResponse(request,url,env){
  if((request.method!=='GET'&&request.method!=='HEAD')||!STATIC_ASSET_PATH.test(url.pathname)||!env?.ASSETS?.fetch)return null;
  const response=await env.ASSETS.fetch(request);
  const headers=new Headers(response.headers);
  headers.set('cache-control','public, max-age=31536000, immutable');
  headers.set('x-atabeh-fast-path','static-assets');
  return new Response(request.method==='HEAD'?null:response.body,{status:response.status,statusText:response.statusText,headers});
}

async function serveInvalidMutation(request,url){
  if(request.method!=='POST')return null;
  const origin=request.headers.get('origin');
  if(origin&&origin!==url.origin)return jsonError('طلب غير مسموح.',403,'same-origin');
  if(!['/api/auth/login','/api/auth/register','/api/checkout'].includes(url.pathname))return null;
  let raw;
  try{raw=await request.clone().text()}catch{return null}
  if(url.pathname==='/api/auth/login'&&!raw.trim())
    return jsonError('يرجى إدخال بريد إلكتروني صحيح وكلمة مرور من 8 أحرف على الأقل.');
  if(url.pathname==='/api/auth/register'&&!raw.trim())
    return jsonError('يرجى التأكد من جميع البيانات المدخلة.');
  if(url.pathname==='/api/checkout'){
    try{
      const body=JSON.parse(raw);
      if(!body||typeof body!=='object'||Array.isArray(body)||!Array.isArray(body.items)||body.items.length===0)
        return jsonError('يرجى تعبئة جميع بيانات الطلب المطلوبة بشكل صحيح.');
    }catch{return jsonError('تعذر قراءة بيانات الطلب.')}
  }
  return null;
}

// R2 is persistent storage, but each read still counts as an R2 operation.
// The regional Cache API keeps repeated public carpet-image requests out of R2.
// Never cache HTML, authenticated responses, videos, ranges, or error responses.
const MAX_EDGE_IMAGE_BYTES = 3 * 1024 * 1024;
function imageCacheRequestEligible(request) {
  return request.method === 'GET' && !request.headers.has('range') &&
    !request.headers.has('if-none-match') && !request.headers.has('if-modified-since') &&
    !request.headers.has('authorization');
}
function imageCacheKey(request) {
  return new Request(request.url, { method: 'GET' });
}
async function readEdgeImage(request) {
  if (!imageCacheRequestEligible(request)) return null;
  try {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    if (!cache) return null;
    const hit = await cache.match(imageCacheKey(request));
    if (!hit) return null;
    const headers = new Headers(hit.headers);
    headers.set('x-atabeh-media-cache', 'HIT');
    return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers });
  } catch { return null; }
}
function cacheEdgeImage(request, response, ctx) {
  if (!imageCacheRequestEligible(request) || response.status !== 200) return response;
  if (!/^image\/(?:avif|jpeg|png|webp|gif)(?:;|$)/i.test(response.headers.get('content-type') || '')) return response;
  const size = Number(response.headers.get('content-length'));
  if (!Number.isFinite(size) || size <= 0 || size > MAX_EDGE_IMAGE_BYTES) return response;
  if (response.headers.has('set-cookie') || /(?:private|no-store)/i.test(response.headers.get('cache-control') || '')) return response;
  response.headers.set('x-atabeh-media-cache', 'MISS');
  try {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    if (cache && typeof ctx?.waitUntil === 'function') {
      ctx.waitUntil(cache.put(imageCacheKey(request), response.clone()).catch(() => {}));
    }
  } catch { /* A cache failure must not prevent image delivery. */ }
  return response;
}

async function serveR2Object(request, env, key, { fallThroughWhenMissing = false, ctx = null } = {}) {
  if (!key) return new Response('Not found', { status: 404 });
  const cached = await readEdgeImage(request);
  if (cached) return cached;
  if (!env?.PRODUCT_MEDIA) return new Response('Media temporarily unavailable', { status: 503 });

  try {
    const headOnly = request.method === 'HEAD';
    const object = headOnly
      ? await env.PRODUCT_MEDIA.head(key)
      : await env.PRODUCT_MEDIA.get(key, { onlyIf: request.headers, range: request.headers });
    if (!object) return fallThroughWhenMissing ? null : new Response('Not found', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    if (object.httpEtag) headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('x-content-type-options', 'nosniff');
    headers.set('cache-control', headers.get('cache-control') || 'public, max-age=31536000, immutable');
    headers.set('x-atabeh-fast-path', 'r2-media');

    if (headOnly) {
      headers.set('content-length', String(object.size));
      return new Response(null, { status: 200, headers });
    }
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
      const bytesReturned = typeof length === 'number' ? length : Math.max(0, object.size - start);
      const end = Math.min(object.size - 1, start + bytesReturned - 1);
      if (bytesReturned > 0 && start <= end) {
        headers.set('content-range', `bytes ${start}-${end}/${object.size}`);
        headers.set('content-length', String(end - start + 1));
        status = 206;
      }
    }
    if (status === 200) headers.set('content-length', String(object.size));
    return cacheEdgeImage(request, new Response(object.body, { status, headers }), ctx);
  } catch (error) {
    console.error('R2 media fast path failed:', error?.message || error);
    return fallThroughWhenMissing ? null : new Response('Media temporarily unavailable', { status: 503 });
  }
}

export async function serveRequestFastPath(request, env, ctx) {
  const url = new URL(request.url);
  const junk=junkPathResponse(request,url);
  if(junk)return junk;
  const asset=await staticAssetResponse(request,url,env);
  if(asset)return asset;
  // Temporary cutover guard. Explicitly opt in only during the final
  // source-database freeze; ordinary deployments never block orders.
  if (env?.ATABEH_MIGRATION_FREEZE === 'freeze-2026-11-02' &&
      !['GET','HEAD','OPTIONS'].includes(request.method)) {
    const api = url.pathname.startsWith('/api/');
    return new Response(api ? JSON.stringify({ error: 'المتجر يجري تحديثاً قصيراً لقاعدة البيانات. يرجى إعادة المحاولة بعد قليل.' }) : 'Temporarily unavailable while the store database is being migrated.', {
      status: 503,
      headers: {
        'content-type': api ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
        'cache-control': 'private, no-store',
        'retry-after': '120',
        'x-atabeh-fast-path': 'database-migration-write-freeze'
      }
    });
  }
  const sessionCookie = env?.SESSION_COOKIE_NAME || 'atabeh_session';
  const hasSession = hasCookie(request, sessionCookie);

  const invalidMutation=await serveInvalidMutation(request,url);
  if(invalidMutation)return invalidMutation;

  if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/api/health/version') {
    const body = JSON.stringify({
      id: env?.CF_VERSION_METADATA?.id || null,
      tag: env?.CF_VERSION_METADATA?.tag || null,
      timestamp: env?.CF_VERSION_METADATA?.timestamp || null
    });
    return new Response(request.method === 'HEAD' ? null : body, {
      status: 200,
      headers: {
        'cache-control': 'private, no-store',
        'content-type': 'application/json; charset=utf-8',
        'x-atabeh-fast-path': 'version'
      }
    });
  }

  // Anonymous probes must not boot Next.js and Prisma merely to discover that
  // they are not authorized. Requests carrying credentials retain the full
  // application authorization checks below this entry point.
  if (url.pathname.startsWith('/api/admin/') && !hasSession && !request.headers.has('authorization')) {
    return new Response(JSON.stringify({ error: 'غير مصرح.' }), {
      status: 401,
      headers: {
        'cache-control': 'private, no-store',
        'content-type': 'application/json; charset=utf-8',
        'x-atabeh-fast-path': 'anonymous-admin-api',
        'x-content-type-options': 'nosniff'
      }
    });
  }

  if ((request.method === 'GET' || request.method === 'HEAD') &&
      (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) &&
      !hasSession && !request.headers.has('authorization')) {
    return new Response(null, {
      status: 307,
      headers: {
        location: new URL('/admin-access', request.url).toString(),
        'cache-control': 'private, no-store',
        'x-atabeh-fast-path': 'anonymous-admin-page'
      }
    });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') return null;

  if (url.pathname.startsWith('/api/media/r2/')) {
    return serveR2Object(request, env, directMediaKey(url.pathname), { ctx });
  }

  const legacy = legacyMediaKey(url);
  if (legacy.matched) {
    const migrated = await serveR2Object(request, env, legacy.key, { fallThroughWhenMissing: true, ctx });
    if (migrated) return migrated;
    return new Response('Not found',{status:404,headers:{'cache-control':'public, max-age=300','x-atabeh-fast-path':'legacy-media-not-migrated'}});
  }

  if (url.pathname === '/api/auth/session' && !url.search && !request.headers.has('authorization')) {
    if (!hasSession) {
      const headers = new Headers({
        'cache-control': 'private, no-store',
        'content-type': 'application/json; charset=utf-8',
        'x-atabeh-fast-path': 'anonymous-session',
        'x-content-type-options': 'nosniff'
      });
      return new Response(request.method === 'HEAD' ? null : JSON.stringify({ authenticated: false, role: null }), {
        status: 200,
        headers
      });
    }
  }

  return null;
}
