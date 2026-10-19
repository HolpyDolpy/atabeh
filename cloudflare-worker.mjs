// Official OpenNext custom-worker pattern: preserve Next.js fetch and add
// a cron handler. Media copier is loaded only for scheduled invocations.
import openNext from './.open-next/worker.js';

export default {
  fetch: openNext.fetch,
  scheduled(_event,env,ctx){
    ctx.waitUntil(
      import('./workers/mediaCron.mjs')
        .then(mod=>mod.runAutomaticMediaCopy(env))
        .catch(error=>console.error('Atabeh media cron failed:',error?.message||error))
    );
  }
};
