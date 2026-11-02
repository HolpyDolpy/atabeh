// Serve eligible cached anonymous pages without loading the Next.js runtime.
import { servePublicPage } from './workers/publicEdgeCache.mjs';
import { serveRequestFastPath } from './workers/requestFastPaths.mjs';

async function renderWithOpenNext(request, env, ctx) {
  const { default: openNext } = await import('./.open-next/worker.js');
  return openNext.fetch(request, env, ctx);
}

export default {
  async fetch(request, env, ctx) {
    // Isolated Supabase proof Workers must not write to either database or
    // become indexed as a duplicate of atabeh.ps.
    if (env?.ATABEH_PREVIEW_MODE === '1') {
      const pathname = new URL(request.url).pathname;
      if (pathname === '/robots.txt') {
        return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Read-only database preview', { status: 403, headers: { 'cache-control': 'no-store' } });
      }
    }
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
