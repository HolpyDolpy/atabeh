// Cloudflare Free: keep repeated anonymous page views out of Next.js/Prisma.
// This is a regional Cache API optimization, not durable storage or auth caching.
const SHOP_PARAMS = new Set(['q','category','filter','size','pattern','sort']);
export function publicPageTtl(request) {
  if (request.method !== 'GET') return 0;
  const h=request.headers;
  if(h.has('cookie')||h.has('authorization')||h.has('range'))return 0;
  if(h.has('rsc')||h.has('next-router-state-tree')||h.has('next-router-prefetch')||
     h.has('next-url')||h.has('x-nextjs-data')||h.has('x-middleware-prefetch'))return 0;
  if(!(h.get('accept')||'').toLowerCase().includes('text/html'))return 0;
  const u=new URL(request.url);
  if(u.search.length>280)return 0;
  if(u.pathname==='/'||u.pathname==='/sale'||u.pathname==='/sale/')
    return u.search?0:45;
  if(u.pathname==='/shop'||u.pathname==='/shop/'){
    for(const key of u.searchParams.keys())if(!SHOP_PARAMS.has(key))return 0;
    return 30;
  }
  if(/^\/product\/[a-zA-Z0-9_-]{1,120}\/?$/.test(u.pathname))
    return u.search?0:30;
  return 0;
}
function canStore(response){
  if(response.status!==200||response.headers.has('set-cookie'))return false;
  if(!(response.headers.get('content-type')||'').toLowerCase().startsWith('text/html'))return false;
  const control=(response.headers.get('cache-control')||'').toLowerCase();
  if(/\b(?:private|no-store|no-cache)\b/.test(control))return false;
  const vary=(response.headers.get('vary')||'').toLowerCase();
  if(vary==='*'||/(?:^|,)\s*(?:cookie|authorization)(?:,|$)/.test(vary))return false;
  return true;
}
export async function servePublicPage(request,env,ctx,render){
  const ttl=publicPageTtl(request);
  if(!ttl)return render(request,env,ctx);
  const cache=typeof caches!=='undefined'?caches.default:null;
  if(!cache)return render(request,env,ctx);
  const key=new Request(request.url,{method:'GET'});
  try{
    const hit=await cache.match(key);
    if(hit){
      const headers=new Headers(hit.headers);
      headers.set('X-Atabeh-Edge-Cache','HIT');
      return new Response(hit.body,{status:hit.status,statusText:hit.statusText,headers});
    }
  }catch(error){console.warn('Atabeh edge cache read unavailable:',error?.message||error)}
  const response=await render(request,env,ctx);
  if(!canStore(response))return response;
  try{
    const headers=new Headers(response.headers);
    headers.set('Cache-Control',`public, max-age=0, s-maxage=${ttl}`);
    headers.delete('x-atabeh-edge-cache');
    const stored=new Response(response.clone().body,{status:response.status,statusText:response.statusText,headers});
    const task=cache.put(key,stored).catch(error=>{
      console.warn('Atabeh edge cache write unavailable:',error?.message||error);
    });
    if(typeof ctx?.waitUntil==='function')ctx.waitUntil(task);else await task;
  }catch(error){console.warn('Atabeh edge cache preparation unavailable:',error?.message||error)}
  return response;
}
