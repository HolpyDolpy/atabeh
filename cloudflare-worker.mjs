// Serve eligible cached anonymous pages without loading the Next.js runtime.
import { servePublicPage } from './workers/publicEdgeCache.mjs';
import { serveRequestFastPath } from './workers/requestFastPaths.mjs';

async function renderWithOpenNext(request, env, ctx) {
  const { default: openNext } = await import('./.open-next/worker.js');
  return openNext.fetch(request, env, ctx);
}

export default {
  async fetch(request, env, ctx) {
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
