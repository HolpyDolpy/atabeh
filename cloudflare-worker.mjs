// Serve eligible cached anonymous pages without loading the Next.js runtime.
import { servePublicPage } from './workers/publicEdgeCache.mjs';
import { serveRequestFastPath } from './workers/requestFastPaths.mjs';

// Prisma's workerd client needs its query compiler as a precompiled module.
// Keep the import request-scoped: workerd must not reuse a request-owned
// promise after that request ends. The compatibility flag in wrangler config
// also makes the runtime safely drop a late module resolution.
const prismaWasmByContext = new WeakMap();
async function ensurePrismaWasm(ctx) {
  if (globalThis.__ATABEH_PRISMA_QUERY_COMPILER_WASM__) return;
  const requestContext = ctx && typeof ctx === 'object' ? ctx : null;
  let ready = requestContext ? prismaWasmByContext.get(requestContext) : null;
  if (!ready) {
    ready = import('./generated/client/internal/query_compiler_bg.wasm')
      .then(({ default: module }) => {
        globalThis.__ATABEH_PRISMA_QUERY_COMPILER_WASM__ = module;
      });
    if (requestContext) prismaWasmByContext.set(requestContext, ready);
  }
  try {
    await ready;
  } catch (error) {
    if (requestContext && prismaWasmByContext.get(requestContext) === ready)
      prismaWasmByContext.delete(requestContext);
    throw error;
  }
}

async function renderWithOpenNext(request, env, ctx) {
  const pathname=new URL(request.url).pathname.replace(/\/+$/,'')||'/';
  if(pathname!=='/shop'&&pathname!=='/api/catalog')await ensurePrismaWasm(ctx);
  const { default: openNext } = await import('./.open-next/worker.js');
  return openNext.fetch(request, env, ctx);
}

// Consolidate historical http:// and www. URLs under the single official
// search canonical. Preserve path and query; do not redirect workers.dev
// preview domains or unrelated hosts.
export function canonicalDomainRedirect(request) {
  const url = new URL(request.url);
  const isApex = url.hostname === 'atabeh.ps';
  const isWww = url.hostname === 'www.atabeh.ps';
  if (!isApex && !isWww) return null;
  if (isApex && url.protocol === 'https:') return null;
  url.hostname = 'atabeh.ps';
  url.protocol = 'https:';
  url.port = '';
  return new Response(null, {
    status: 301,
    headers: {
      location: url.toString(),
      'cache-control': 'public, max-age=86400'
    }
  });
}


// Some customer routes were historically indexed while robots.txt blocked
// Google from reading their <meta name="robots" content="noindex">. Apply
// the same instruction at the Worker response layer even for cached HTML.
const NOINDEX_CUSTOMER_PATHS = new Set([
  '/account', '/cart', '/checkout', '/login', '/logout', '/register',
  '/verify-email', '/forgot-password', '/reset-password'
]);
export function enforceCustomerNoindex(request, response) {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
  if (!NOINDEX_CUSTOMER_PATHS.has(pathname)) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  // Customer-flow HTML must remain private even when the framework emits
  // an s-maxage hint for an otherwise static route.
  headers.set('Cache-Control', 'private, no-store');
  headers.delete('Surrogate-Control');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export function enforceSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  headers.set('X-Frame-Options', 'DENY');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function catalogCacheRequest(request){
  const url=new URL(request.url);
  return request.method==='GET'&&url.pathname==='/api/catalog'&&!request.headers.has('authorization')
    ?new Request(url.toString(),{method:'GET'})
    :null;
}

const CATALOG_CACHE_KEYS=['optionsOnly','offset','q','category','filter','size','pattern','sort'];
const CATALOG_DURABLE_TTL_MS=300_000;
function catalogDurableKey(request){
  const url=new URL(request.url);
  if(request.method!=='GET'||url.pathname!=='/api/catalog'||request.headers.has('authorization'))return '';
  const query=CATALOG_CACHE_KEYS.filter(key=>url.searchParams.has(key)).sort().map(key=>`${encodeURIComponent(key)}=${encodeURIComponent(String(url.searchParams.get(key)||'').slice(0,80))}`).join('&');
  // JSON catalog responses have a stable schema and a 60s TTL. Keep this
  // namespace across releases so a new Worker version does not force every
  // Cloudflare colo to cold-start the database query again.
  return `catalog-api/v1/${query||'all'}.json`;
}

async function readCatalogDurable(request,env){
  const key=catalogDurableKey(request,env);
  if(!key||!env?.PRODUCT_MEDIA)return null;
  const object=await env.PRODUCT_MEDIA.get(key);
  if(!object?.body)return null;
  const expiresAt=Number(object.customMetadata?.expiresAt||0);
  if(expiresAt&&expiresAt<=Date.now())return null;
  const headers=new Headers();
  object.writeHttpMetadata?.(headers);
  headers.set('content-type','application/json; charset=utf-8');
  headers.set('cache-control','public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  headers.set('x-atabeh-catalog-cache','R2');
  return new Response(object.body,{status:200,headers});
}

async function writeCatalogDurable(request,response,env){
  const key=catalogDurableKey(request,env);
  if(!key||!env?.PRODUCT_MEDIA||response.status!==200)return;
  await env.PRODUCT_MEDIA.put(key,await response.clone().arrayBuffer(),{
    httpMetadata:{contentType:'application/json; charset=utf-8',cacheControl:'public, max-age=0, s-maxage=300, stale-while-revalidate=600'},
    customMetadata:{expiresAt:String(Date.now()+CATALOG_DURABLE_TTL_MS)}
  });
}

export {catalogDurableKey};

export default {
  async fetch(request, env, ctx) {
    const redirect = canonicalDomainRedirect(request);
    if (redirect) return enforceSecurityHeaders(enforceCustomerNoindex(request, redirect));
    const catalogKey=catalogCacheRequest(request);
    if(catalogKey){
      const hit=await caches.default.match(catalogKey);
      if(hit)return enforceSecurityHeaders(hit);
      const durable=await readCatalogDurable(request,env);
      if(durable)return enforceSecurityHeaders(durable);
    }
    const fastResponse = await serveRequestFastPath(request, env, ctx);
    if (fastResponse) return enforceSecurityHeaders(enforceCustomerNoindex(request, fastResponse));
    const response = await servePublicPage(request, env, ctx, renderWithOpenNext);
    if(catalogKey&&response.ok)ctx.waitUntil(Promise.allSettled([
      caches.default.put(catalogKey,response.clone()),
      writeCatalogDurable(request,response,env)
    ]));
    return enforceSecurityHeaders(enforceCustomerNoindex(request, response));
  },
  scheduled(_event, env, ctx) {
    ctx.waitUntil(
      import('./workers/mediaCron.mjs')
        .then(mod => mod.runAutomaticMediaCopy(env))
        .catch(error => console.error('Atabeh media cron failed:', error?.message || error))
    );
  }
};
