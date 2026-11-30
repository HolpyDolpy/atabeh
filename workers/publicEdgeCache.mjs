// Cloudflare Free: keep repeated anonymous page views out of Next.js/Prisma.
// Cache API is the fast regional L1; R2 is a small global L2 so a request in a
// new Cloudflare region does not have to cold-start the full Next.js runtime.
// Bump after public HTML changes so regional and R2 snapshots cannot hide updated page hints.
// Keep the old cache namespace while the original DB is still active.
// Use a separate namespace automatically when the TWO cutover flags are set.
function pageCacheBaseRevision(env) {
  return env?.ATABEH_DB_PROVIDER === 'supabase' &&
        env?.ATABEH_SUPABASE_CUTOVER_APPROVED === '2026-11-02' ? 'v16' : 'v4';
}

function pageCacheRevision(env) {
  const base=pageCacheBaseRevision(env);
  // HTML contains build-specific Next chunk names. Never reuse a snapshot
  // from another Worker release after a deployment.
  const release=String(env?.CF_VERSION_METADATA?.id||'')
    .replace(/[^a-zA-Z0-9_-]/g,'').slice(0,32);
  return release?`${base}-${release}`:base;
}
const SHOP_PARAMS = new Set(['q','category','filter','size','pattern','sort']);
const SAFE_PUBLIC_COOKIE_NAMES = new Set(['cf_clearance','__cf_bm','_cfuvid','atabeh_locale']);

function hasPrivateCookie(request) {
  const cookie = request.headers.get('cookie') || '';
  if (!cookie) return false;
  return cookie.split(';').some(part => {
    const name = part.trim().split('=', 1)[0];
    return Boolean(name) && !SAFE_PUBLIC_COOKIE_NAMES.has(name);
  });
}
// Only editorial and informational routes are cacheable as anonymous HTML.
// Cart, checkout, account, and auth pages stay dynamic even without a cookie:
// they are customer flows and must never be placed in a shared HTML cache.
const staleRefreshStartedAt=new Map();
const STATIC_PUBLIC_PAGES = new Set([
  '/about','/contact','/privacy','/returns','/shipping'
]);

function shouldRefreshStalePage(key){
  const now=Date.now();
  const last=staleRefreshStartedAt.get(key)||0;
  if(now-last<30_000)return false;
  staleRefreshStartedAt.set(key,now);
  for(const [candidate,started] of staleRefreshStartedAt){
    if(now-started>120_000)staleRefreshStartedAt.delete(candidate);
  }
  if(staleRefreshStartedAt.size>300){
    const oldest=staleRefreshStartedAt.keys().next().value;
    if(oldest)staleRefreshStartedAt.delete(oldest);
  }
  return true;
}

function normalizedPath(pathname){
  return pathname.length>1&&pathname.endsWith('/')?pathname.slice(0,-1):pathname;
}

// The shop HTML is a static shell. Query parameters belong to the client-side
// catalog request, so never let a direct filtered URL cold-render the dynamic
// root layout/header on the Worker CPU budget.
function normalizedPublicRequest(request){
  const url=new URL(request.url);
  if(normalizedPath(url.pathname)==='/shop'&&url.search){
    url.search='';
    return new Request(url.toString(),request);
  }
  return request;
}

export function publicPageTtl(request) {
  if (request.method !== 'GET') return 0;
  const h=request.headers;
  if(hasPrivateCookie(request)||h.has('authorization')||h.has('range'))return 0;
  if(h.has('rsc')||h.has('next-router-state-tree')||h.has('next-router-prefetch')||
     h.has('next-url')||h.has('x-nextjs-data')||h.has('x-middleware-prefetch'))return 0;
  if(!(h.get('accept')||'').toLowerCase().includes('text/html'))return 0;
  const u=new URL(request.url);
  if(u.search.length>280)return 0;
  const pathname=normalizedPath(u.pathname);
  if(pathname==='/'){
    const keys=[...u.searchParams.keys()];
    // Deployment links use ?nav=<version> as a harmless release marker. It
    // must not force a cold Next/Prisma render on the 10ms Worker plan.
    return keys.length===0||keys.every(key=>key==='nav')?45:0;
  }
  if(pathname==='/sale')
    return u.search?0:45;
  if(pathname==='/shop'){
    for(const key of u.searchParams.keys())if(!SHOP_PARAMS.has(key))return 0;
    return 30;
  }
  // Product pages do not read query parameters. Treat preview/debug/tracking
  // markers as the same public page so they cannot force a cold ORM render.
  if(/^\/product\/[a-zA-Z0-9_-]{1,120}$/.test(pathname)) return 30;
  if(STATIC_PUBLIC_PAGES.has(pathname)) return u.search ? 0 : 300;
  return 0;
}

// Only bounded, query-free URLs use R2. This prevents arbitrary search terms
// from consuming R2 write operations while still covering the expensive pages.
function durablePageKey(request,env,revision=pageCacheRevision(env)){
  const u=new URL(request.url);
  const pathname=normalizedPath(u.pathname);
  const releaseMarker=pathname==='/'&&[...u.searchParams.keys()].every(key=>key==='nav');
  const productPath=/^\/product\/[a-zA-Z0-9_-]{1,120}$/.test(pathname);
  if(u.search&&!releaseMarker&&!productPath)return '';
  if(pathname==='/'||pathname==='/sale'||pathname==='/shop'||STATIC_PUBLIC_PAGES.has(pathname)||productPath){
    return `edge-pages/${revision}${pathname==='/'?'/home':pathname}.html`;
  }
  return '';
}

async function readDurablePage(request,env,ttl){
  const key=durablePageKey(request,env);
  if(!key||!env?.PRODUCT_MEDIA)return null;
  // A release-specific namespace prevents stale Next chunk references, but a
  // fresh deployment must not take the storefront down while that namespace
  // is cold. Reuse the last safe snapshot as a bounded fallback; the normal
  // background refresh will replace it with the current release when possible.
  const legacyKey=durablePageKey(request,env,pageCacheBaseRevision(env));
  const keys=legacyKey===key?[key]:[key,legacyKey];
  let object=null;
  let servedKey=key;
  for(const candidate of keys){
    object=await env.PRODUCT_MEDIA.get(candidate);
    if(object?.body){servedKey=candidate;break;}
  }
  if(!object?.body)return null;
  let body=object.body;
  if(servedKey!==key){
    // Legacy HTML is safe only while this release still owns every referenced build chunk.
    const bytes=await new Response(body).arrayBuffer();
    const html=new TextDecoder().decode(bytes);
    const assets=[...new Set([...html.matchAll(/(?:src|href)=["'](\/_next\/static\/[^"']+)["']/g)].map(match=>match[1]))].slice(0,64);
    if(!assets.length||!env?.ASSETS?.fetch)return null;
    const checks=await Promise.all(assets.map(path=>env.ASSETS.fetch(new Request(new URL(path,request.url),{method:'HEAD'}))));
    if(checks.some(response=>!response.ok))return null;
    body=bytes;
  }
  const expiresAt=Number(object.customMetadata?.expiresAt||0);
  // Older snapshots may not have custom metadata. They are still safer than
  // booting a full Next render on Cloudflare Free, so serve them stale and
  // refresh in the background instead of turning a cache metadata miss into a
  // storefront outage.
  const stale=!Number.isFinite(expiresAt)||expiresAt<=Date.now();
  const headers=new Headers();
  object.writeHttpMetadata(headers);
  headers.set('cache-control',`public, max-age=0, s-maxage=${stale?15:Math.max(1,Math.min(ttl,Math.ceil((expiresAt-Date.now())/1000)))}`);
  headers.set('x-atabeh-edge-cache','R2');
  if(servedKey!==key)headers.set('x-atabeh-cache-fallback','legacy');
  if(stale)headers.set('x-atabeh-cache-stale','1');
  headers.set('x-content-type-options','nosniff');
  return new Response(body,{status:200,headers});
}

async function writeDurablePage(request,response,env,ttl){
  const key=durablePageKey(request,env);
  if(!key||!env?.PRODUCT_MEDIA)return;
  const contentType=response.headers.get('content-type')||'text/html; charset=utf-8';
  const durableTtl=ttl>=300?900:300;
  // R2 requires a body with a known length. Buffer only this cloned, bounded
  // HTML response in waitUntil; the response returned to the shopper streams.
  const body=await response.arrayBuffer();
  await env.PRODUCT_MEDIA.put(key,body,{
    httpMetadata:{contentType,cacheControl:`public, max-age=0, s-maxage=${ttl}`},
    customMetadata:{expiresAt:String(Date.now()+durableTtl*1000)}
  });
}
function canStore(response){
  if(response.status!==200||response.headers.has('set-cookie'))return false;
  if(!(response.headers.get('content-type')||'').toLowerCase().startsWith('text/html'))return false;
  // Next marks every dynamically rendered App Router page private/no-store,
  // including public product and shop HTML. Eligibility was already decided
  // from an explicit route list with no Cookie or Authorization header, so it
  // is safe to normalize that framework default on the stored copy only.
  const vary=(response.headers.get('vary')||'').toLowerCase();
  if(vary==='*'||/(?:^|,)\s*(?:cookie|authorization)(?:,|$)/.test(vary))return false;
  return true;
}

async function storeRenderedPage(request,response,env,cache,key,ttl){
  if(!canStore(response))return false;
  const headers=new Headers(response.headers);
  headers.set('Cache-Control',`public, max-age=0, s-maxage=${ttl}`);
  headers.delete('x-atabeh-edge-cache');
  headers.delete('x-atabeh-cache-stale');
  const stored=new Response(response.clone().body,{status:response.status,statusText:response.statusText,headers});
  const durable=new Response(response.clone().body,{status:response.status,statusText:response.statusText,headers});
  const results=await Promise.allSettled([
    cache.put(key,stored),
    writeDurablePage(request,durable,env,ttl)
  ]);
  for(const result of results)if(result.status==='rejected')
    console.warn('Atabeh page cache write unavailable:',result.reason?.message||result.reason);
  return true;
}

export async function servePublicPage(request,env,ctx,render){
  const ttl=publicPageTtl(request);
  if(!ttl)return render(request,env,ctx);
  const renderRequest=normalizedPublicRequest(request);
  const cache=typeof caches!=='undefined'?caches.default:null;
  if(!cache)return render(request,env,ctx);
  const cacheUrl = new URL(renderRequest.url);
  if(normalizedPath(cacheUrl.pathname)==='/' && [...cacheUrl.searchParams.keys()].every(key=>key==='nav'))
    cacheUrl.search='';
  if(/^\/product\/[a-zA-Z0-9_-]{1,120}\/?$/.test(cacheUrl.pathname))
    cacheUrl.search='';
  cacheUrl.searchParams.set('__atabeh_page_cache_rev', pageCacheRevision(env));
  const key = new Request(cacheUrl.toString(), { method: 'GET' });
  try{
    const hit=await cache.match(key);
    if(hit){
      const headers=new Headers(hit.headers);
      headers.set('X-Atabeh-Edge-Cache','HIT');
      return new Response(hit.body,{status:hit.status,statusText:hit.statusText,headers});
    }
  }catch(error){console.warn('Atabeh edge cache read unavailable:',error?.message||error)}
  try{
    const durable=await readDurablePage(renderRequest,env,ttl);
    if(durable){
      // Never expose a visitor to a cold Next.js render merely because the
      // global snapshot expired. Serve the last known-safe public HTML first,
      // then refresh it in the background. Checkout still validates current
      // price, availability and stock against PostgreSQL before placing an order.
      const stale=durable.headers.get('x-atabeh-cache-stale')==='1';
      const fallback=durable.headers.get('x-atabeh-cache-fallback')==='legacy';
      const task=(async()=>{
        try{await cache.put(key,durable.clone())}
        catch(error){console.warn('Atabeh regional cache fill unavailable:',error?.message||error)}
        if((!stale&&!fallback)||!shouldRefreshStalePage(key.url))return;
        try{
          const refreshed=await render(renderRequest,env,ctx);
          await storeRenderedPage(renderRequest,refreshed,env,cache,key,ttl);
        }catch(error){console.warn('Atabeh stale page refresh unavailable:',error?.message||error)}
      })();
      if(typeof ctx?.waitUntil==='function')ctx.waitUntil(task);else await task;
      return durable;
    }
  }catch(error){console.warn('Atabeh R2 page cache read unavailable:',error?.message||error)}
  const response=await render(renderRequest,env,ctx);
  if(!canStore(response))return response;
  try{
    const task=storeRenderedPage(renderRequest,response,env,cache,key,ttl);
    if(typeof ctx?.waitUntil==='function')ctx.waitUntil(task);else await task;
  }catch(error){console.warn('Atabeh edge cache preparation unavailable:',error?.message||error)}
  return response;
}
