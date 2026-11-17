# CPU and cache report

Measured 17 November 2026 against the optimized local Next.js production build. These are route-segment wall times from `console.time` plus end-to-end localhost timings; they are not Cloudflare's billed CPU metric. The local measurement had no database credential, so catalog reads used the existing preview fallback. Production CPU must be confirmed in Workers Observability after staging deploy.

| Route | Cold/local segment | Warm/local segment | Warm HTTP total | Runtime behavior |
| --- | ---: | ---: | ---: | --- |
| Home `/` | 25.27 ms route; 18.98 ms catalog task | Served as prerendered ISR | 4.48 ms | 300-second ISR and Worker Cache API; cached requests do not execute the route |
| Shop `/shop` | 1.85 ms shell | 0.31 ms shell | 23.74 ms | SQL filtering/count/pagination, 24 rows per page, 300-second data and HTML cache |
| Product `/product/[slug]` | 15.88 ms | 0.79 ms | 18.50 ms | 300-second product/related cache; room studio moved to a lazy chunk |
| Checkout `/api/checkout` | 2.41 ms to unavailable-DB boundary | 0.13 ms validation | 3.42 ms validation | Never shared-cached; pricing and inventory validation remain server-authoritative |
| Login `/api/auth/login` | 6.55 ms to unavailable-DB boundary | 0.14 ms validation | 3.92 ms validation | Never shared-cached; rate limit and credential work remain private |

## Changes

- OpenNext incremental data/ISR entries use R2 as the durable store and Cloudflare Cache API as a regional five-minute layer.
- Public home, shop/category-query, sale and product HTML use a 300-second anonymous Worker cache. Authenticated, RSC, checkout, account, admin and unknown-query traffic bypass it.
- `lib/catalogCache.js` selects only card/detail fields. Shop filtering, sorting, count and 24-row pagination now run in PostgreSQL instead of loading and fuzzy-sorting up to 90 products in JavaScript.
- Filter choices use bounded SQL `distinct` queries instead of scanning 2,000 variants.
- Product, category and sitemap edits invalidate the shared `catalog` tag and the affected public paths through `lib/cacheInvalidation.js`.
- One Prisma/pg client with a one-connection pool is reused per warm isolate; Hyperdrive remains the external connection layer.
- Static `/_next/static`, `/images`, `/videos` and `/fonts` requests go directly to the ASSETS binding. Product media goes directly to R2 in the Worker fast path with immutable caching. Missing legacy R2 objects return 404 instead of querying PostgreSQL for image bytes.
- Common WordPress, PHP, environment-file and repository probes return a cached 404 before Next.js or Prisma loads.

## 10 ms conclusion

Cache hits, static assets, junk probes and validation failures stay below 10 ms in the local route timers. Cold local Node renders for home and product exceed 10 ms, so the free-plan target depends on the new Cache API/ISR hit path. A staging deployment should verify `cpuTime` p95 for cache misses; if uncached authenticated or product-miss requests exceed 10 ms, move those workloads to Workers Paid rather than removing validation.

## Assumptions

- Legacy product media has completed the existing R2 migration. An unmigrated legacy object now fails closed instead of waking a dynamic database media route.
- `NEXT_INC_CACHE_R2_BUCKET` may share the existing media bucket because OpenNext writes under its dedicated `incremental-cache` prefix.
- Public catalog edits may take up to the five-minute regional cache TTL to disappear in a different Cloudflare region; the Next tag/path entries are invalidated immediately in the edit region.
