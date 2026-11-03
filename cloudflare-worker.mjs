// Serve eligible cached anonymous pages without loading the Next.js runtime.
import { servePublicPage } from './workers/publicEdgeCache.mjs';
import { serveRequestFastPath } from './workers/requestFastPaths.mjs';

async function renderWithOpenNext(request, env, ctx) {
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

export default {
  async fetch(request, env, ctx) {
    const redirect = canonicalDomainRedirect(request);
    if (redirect) return redirect;
    const fastResponse = await serveRequestFastPath(request, env);
    if (fastResponse) return fastResponse;
    return servePublicPage(request, env, ctx, renderWithOpenNext);
  },
  scheduled(_event, env, ctx) {
    ctx.waitUntil(
      import('./workers/mediaCron.mjs')
        .then(mod => mod.runAutomaticMediaCopy(env))
        .catch(error => console.error('Atabeh media cron failed:', error?.message || error))
    );
  }
};
