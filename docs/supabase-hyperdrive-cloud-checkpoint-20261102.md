# Atabeh — Prisma → Supabase cloud-only migration checkpoint (2026-11-02)

## Safety / rollout boundary
- Live customer storefront: https://atabeh.ps — DO NOT repoint its database or change its Cloudflare Worker settings until the cutover gates below are satisfied.
- Existing production app's code/deployment branch: `migration/cloudflare-supabase`. This branch name does **not** mean the live Worker currently uses Supabase.
- Isolated Hyperdrive tester (preview-v4): `https://migration-cloudflare-supabase-preview-v4-atabeh-store-staging.atabeh-royal-carpet-store.workers.dev`
- Target Supabase project ref: `mqkslejuiuypqltoycmj`, eu-west-2. Do not use the obsolete `kvcyjmqdzxegtckfdpxv` reference in older instructions.
- Preview Cloudflare Hyperdrive binding: `HYPERDRIVE`, ID `16e94a4bc64249148e3f837574248e5c`.
- Never commit DB credentials, run migrations against the original source, delete original customer/order data, or use a local PC.

## Verified in this checkpoint
1. Target Supabase project is ACTIVE_HEALTHY. Prisma public tables present.
2. `/api/health/database` on isolated tester responds `{"ok":true,"database":"reachable"}`. Target `pg_stat_activity` reports idle sessions under `application_name='Cloudflare Hyperdrive'` and `usename='prisma'` after requesting preview. This directly establishes the database connection path.
3. Latest read-only **core business parity audit** passed across 9 tables with exact row hashes and counts, after excluding permitted image URL substitutions: Category 16; Product 34; Variant 156; User 7; Order 2; OrderItem 2; EmailVerificationToken 1; PasswordResetToken 1; SiteSetting 15.
4. Session and RateLimit rows differ (operational records), so **raw full-row parity did not pass**. Source Session 26 vs Supabase Session 27 during audit.
5. A catalog media check is added on this independent audit branch and must be reviewed separately before cutover. As of initial survey: category images 4 R2 / 12 embedded; product images 21 R2 / 13 embedded; variant images 52 R2 / 104 embedded. Product gallery has 106 entries, including 53 structured detail entries.
6. `public` Supabase tables have RLS enabled and no public policies, which is appropriate for direct server-side Prisma with restricted client API access. Confirm grants/roles before exposing future Data API endpoints.

## GitHub audit
- Parity pass: https://github.com/HolpyDolpy/atabeh/actions/runs/41463468716
- Read-only audit workflow: `.github/workflows/atabeh-supabase-readonly-recheck.yml`.
- The workflow validates connection destinations before executing SQL; TLS `verify-full` uses the official Supabase CA from `lib/db.js`.
- The app's deployed assets, live domain and customer database were **not** modified by this audit.

## Remaining production cutover gates
- Verify all R2 and embedded images (including product galleries, structured gallery/detail images, hero poster/video, and showcase assets) on the isolated preview with actual HEAD/GET and content checks.
- Verify customer registration/login and session handling on preview using deliberately created test accounts; protect real accounts and avoid changing customer data.
- Verify admin authorization, private R2 uploads, password reset and Resend email flows without affecting live business.
- Test checkout and concurrent inventory deduction using controlled test products/orders in a **separate, disposable staging database** or a transaction rollback strategy—not against real customer production orders.
- Take and verify source and target database backups before any cutover.
- During a scheduled cutover, temporarily stop writes to the old source, perform a final read-only parity audit, synchronise any legitimate late business writes and media, and validate rollback. Never run `scripts/copy-postgres-to-supabase.mjs` on a populated destination: it intentionally rejects nonempty tables.
- Decide explicitly whether to invalidate old session cookies and rate-limit records at cutover. Never transfer or overwrite live sessions casually.
- Change production to Supabase Hyperdrive only after all gates pass and the user separately authorizes production cutover.

## Important distinctions
- Prisma remains the ORM. Only the PostgreSQL host is planned to move to Supabase; replacing the application authentication with Supabase Auth is not required.
- The preview uses Hyperdrive; the production branch's current PrismaPg connection still reads `DATABASE_URL`. The isolated branch is intentionally not merged into that deploy branch.
