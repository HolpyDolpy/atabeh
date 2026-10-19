import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache';
import { withRegionalCache } from '@opennextjs/cloudflare/overrides/incremental-cache/regional-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';

// Persist Next.js data/ISR cache between Worker requests. Without a persistent
// incremental cache, repeated navigation refetches the same costly PostgreSQL
// records and recreates huge product data under Workers Free's 10ms CPU budget.
// R2 cache keys occupy incremental-cache/, never public media paths.
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, {
    mode: 'short-lived'
  }),
  queue: doQueue
});
