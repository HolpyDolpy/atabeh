# Atabeh edit-mode report

Date: 17 November 2026

This report records the four requested phases. The redesign was kept in place; the work focused on performance, authentication hardening, product trust content, analytics, and launch readiness.

## Commits

The phases were completed and committed in order:

1. `a4eb5c5` — Optimize Cloudflare catalog CPU and caching
2. `c873021` — Migrate authentication hashing to Web Crypto
3. `c483d00` — Add product trust content and reviews
4. Phase 4 — Add analytics and launch readiness checks (this commit)

## Phase 1 — CPU limit and caching

- Added route timing around home, shop, product, checkout, and login.
- Added bounded SQL catalog reads, SQL filtering/count/pagination, one reusable database client per isolate, and retained Hyperdrive.
- Added 300-second public cache/ISR behavior, R2-backed incremental cache configuration, and catalog cache invalidation hooks for product/category/sitemap edits.
- Added early handling for junk paths and static media, with long-lived caching for assets/media.
- Lazy-loaded the room preview studio and quick-view code paths.
- Recorded the local route measurements and production caveats in [CPU_REPORT.md](CPU_REPORT.md).

The local report is wall time, not Cloudflare billed CPU. Production must confirm p95 `cpuTime` in Workers Observability after staging deployment.

## Phase 2 — authentication hashing

- Added Web Crypto PBKDF2-HMAC-SHA256 with 16-byte random salts, constant-time comparison, and the `pbkdf2$iter$salt$hash` format.
- New registration and reset hashes use 600,000 iterations. Legacy bcrypt hashes are verified only when encountered and are lazily migrated after a successful login.
- Added IP/email rate limiting, a fixed dummy hash for missing users, and consistent login/role failure responses.
- Added benchmark and legacy-hash counting scripts plus tests for PBKDF2 and bcrypt formats.

The local median for 600,000 iterations was 181.962ms. No defensible PBKDF2 setting fit the Workers Free 10ms CPU allowance on the development host, so the report recommends confirming this path on Workers Paid rather than weakening the work factor. See [AUTH_CPU.md](AUTH_CPU.md).

## Phase 3 — content and trust

- Added optional product subtitle and color fields with the Prisma migration `202611170001_product_content_reviews`.
- Added gallery metadata with required alt text, drag/reorder controls, and warnings for fewer than three images or no room-scene image.
- Added reviews with approval state, rating, city, text, and up to three photos; added admin review management and public approved-review rendering.
- Added conditional Review/AggregateRating structured data only when approved reviews exist.
- Added the Arabic custom-size WhatsApp action with product, link, and size in the prefilled message.

The migration must run before enabling the Phase 3 admin/public paths in production. Checkout pricing and the database schema outside this stated migration were not changed.

## Phase 4 — analytics and launch readiness

- Added a small allow-listed analytics helper for `add_to_cart`, `whatsapp_click`, `checkout_start`, `order_placed`, `search`, `filter_use`, `room_preview_open`, and `sale_card_click`.
- Added a lazy Cloudflare Web Analytics beacon and a Zaraz bridge/queue. The Web Analytics token is read from `NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN`; no secret was added to the repository.
- Added event attributes to the relevant product, cart, checkout, WhatsApp, sale, and room-preview interactions.
- Added Arabic 404 and error pages with search and WhatsApp recovery actions.
- Added [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) with staging, phone, RTL, performance, SEO, analytics, Google Business Profile, and Search Console checks.
- Added [lighthouse-phase4-mobile.json](../artifacts/lighthouse-phase4-mobile.json) as the local measurement artifact.

Cloudflare Web Analytics alone does not provide custom event tracking; the eight event names require Zaraz or an equivalent event destination to be configured for the account. The checklist calls this out explicitly.

## Verification and measurements

Each phase ran the required gate before its commit. The final Phase 4 gate passed:

```text
npm run lint                 pass (existing <img> lint warnings only)
npm run build                pass
node --test tests/*.test.mjs pass — 87 tests
```

The local OpenNext Cloudflare preview Lighthouse run measured:

| Metric | Result |
| --- | ---: |
| Performance | 96 |
| Accessibility | 100 |
| Best practices | 96 |
| SEO | 100 |
| FCP | 1.38s |
| LCP | 2.73s |
| CLS | 0 |
| TBT | 22ms |

The build reports about 103KB shared first-load JavaScript and 117KB first-load JavaScript for the home route in the local production output. The preview had no database credentials, so it exercised the existing catalog fallback; staging must repeat the test with real DB/R2 bindings.

## Assumptions and deployment notes

- No environment variable was renamed and no secret/API key was committed.
- The existing admin/auth, checkout pricing, and order validation behavior was preserved. Phase 3 adds only the requested content/review administration and gallery controls.
- The disabled email-request reset flow remains disabled; existing one-time reset-token handling remains supported.
- Run the Prisma migration before production rollout, configure the Web Analytics token/Zaraz destinations, then repeat smoke tests and Lighthouse on staging.
- This work is committed on the current feature branch. It was not pushed or deployed to production by this edit pass.
