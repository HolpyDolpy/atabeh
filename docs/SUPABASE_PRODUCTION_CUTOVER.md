# Manar Al Atabeh Carpets — Supabase database cutover

**Status:** PENDING — intentionally not merged/deployed to production.

## Goal
Use **Supabase Postgres** (project `mqkslejuiuypqltoycmj`, London) as the database
for `atabeh.ps` / Cloudflare Worker `atabeh-store-staging`. Keep Prisma ORM,
the existing login/account model, R2 media delivery, and existing store URLs.
Do **not** move to Cloudflare D1 or reset any user/order/inventory data.

## Verified baseline — November 2, 2026
- Live original Prisma Postgres source reachable via a secure GitHub cloud runner.
- Supabase destination is ACTIVE_HEALTHY and has all 11 application business tables.
- Read-only source/destination normalized content digest audit succeeded:
  nine critical tables **match**, including user accounts, categories, products,
  variants and stock, orders, order items, email/password verification tokens and
  site settings (excluding media URL fields intentionally migrated to R2).
- Source active sessions: 26; Supabase sessions: 27. RateLimit rows 33/33 but
  content differs. These are ephemeral security records and must be reconciled
  carefully; do not reset users, passwords, orders, or product inventory.
- Image references in Supabase include both embedded base64 media and R2 URLs,
  as designed. Do not discard either format.
- Both original database and Supabase were **read only** during this audit.
- Audit run: https://github.com/HolpyDolpy/atabeh/actions/runs/41463468716

## Pre-cutover mandatory checks
1. **Verify Hyperdrive's origin.** The existing Hyperdrive config is
   `16e94a4bc64249148e3f837574248e5c`. The live Worker's independent
   `GET /api/health/hyperdrive` must respond with `{"ok":true}`. The endpoint intentionally does not reveal provider identity.
   before any database selection is changed. It does **not** mean live store
   traffic has been moved yet.
2. Confirm the Hyperdrive origin points to `mqkslejuiuypqltoycmj` and uses
   TLS; disable or critically review read-query caching to avoid stale stock.
3. Verify product images, catalog prices/stock, and user/order schemas are still
   equivalent. Re-run the cloud-only parity audit immediately before cutover.
4. Take trusted backups/checkpoints of *both* the original and Supabase databases.
   Do not log private customer rows or commit secrets.
5. Coordinate a short freeze of checkout/admin inventory mutations while the
   last audit and Cloudflare cutover deploy happen, or an equivalent CDC/delta
   sync must capture concurrent changes. Otherwise orders can be lost.
6. Keep Cloudflare deployment secrets in provider dashboard, not GitHub or chat.
   GitHub currently has NO `CLOUDFLARE_API_TOKEN` or
   `CLOUDFLARE_ACCOUNT_ID`, so direct Wrangler deployment from GitHub is
   unavailable; Cloudflare Git Builds remains the authoritative deployer.

## Activation PR
The separate PR `migration/supabase-cutover-ready-20261102` adds:
- The code recognizes `ATABEH_DB_PROVIDER=supabase`, but does NOT set it on deploy.
  Activation requires BOTH `ATABEH_DB_PROVIDER=supabase` and
  `ATABEH_SUPABASE_CUTOVER_APPROVED=2026-11-02` in the Cloudflare Worker
  configuration, only after all the verification gates pass.
- Fail-closed DB adapter selection of
  `env.HYPERDRIVE.connectionString`, while keeping Prisma/pg ORM.
- No schema destructive operations, database password changes, or account reset.

**Only merge this PR when every gate above passes.** Merging into
`migration/cloudflare-supabase` automatically triggers Cloudflare Git Builds,
which may also serve **atabeh.ps**. Never merge as a speculative test.

## Post-cutover
Confirm `/api/health/database` reports only `{"ok":true}`. Provider fingerprints are intentionally private.
Run the store smoke tests and verify products, prices, media, login, registration,
order history, order creation and stock deduction in the deployed version.
Monitor Cloudflare Worker errors and Supabase resource usage.

Do not simply switch back to Prisma Postgres if new users, sessions, orders,
stock edits or other writes already exist on Supabase: that would split the
database history and lose writes. Snapshot and forward-sync before rollback.
Keep the source database as an archive only after the cutover is validated.

## Verified publication blockers — November 2, 2026
- The latest Cloudflare staging build for the read-only Hyperdrive probe passed,
  but the smoke test failed waiting for a new deployment (run 41465632405).
  The public Worker still serves the older version and /api/health/hyperdrive
  returns 404; therefore Hyperdrive origin is **not yet verified**.
- A cloud image audit on the isolated Hyperdrive preview reported 70 HTTP 503
  fallback responses out of 241 tested media references (run 41466467401).
  The audit uses synthetic `?v=audit` URLs, so these failures do not prove
  the same number of real customer image URLs fail, but the fallback must be
  validated using actual versioned URLs before cutover.
- Cloudflare's documentation warns that Hyperdrive's eligible read queries may
  be cached for 60 seconds by default and writes do not invalidate this cache.
  Verify the current config is caching-disabled (or appropriately bypassed)
  for inventory/order correctness.
- GitHub Actions has NO Cloudflare API token or account ID. The automated
  Worker proof cannot manage deployments with current connector permissions.

Do NOT merge this draft PR or enable ATABEH_DB_PROVIDER until these checks pass.
See: https://developers.cloudflare.com/hyperdrive/get-started/

Current status: the GitHub code deployment alone cannot activate Supabase; both cutover flags must be set. Hyperdrive query caching must be disabled before activation.


## Zero-data-loss order transition
The cutover support code also recognizes an explicit temporary write freeze:
`ATABEH_MIGRATION_FREEZE=freeze-2026-11-02`. During this window all
non-GET/HEAD/OPTIONS requests to `/api/` return 503 and `Retry-After: 120`.
Normal site browsing remains available; this setting is not configured by
default. Its use can temporarily prevent checkout, login, and admin changes.

For activation:
1. Confirm Hyperdrive origin is Supabase AND Prisma ORM proof passes.
2. Confirm Cloudflare Hyperdrive **query caching is disabled**; session and
   inventory reads must not remain stale after writes.
3. Deploy the maintenance-freeze flag, verify checkout writes are blocked, and
   stop any external order/inventory/admin writes.
4. Complete a final parity audit and a session/rate-limit synchronization in
   the cloud runner, and ensure recoverable backups are available.
5. Deploy BOTH `ATABEH_DB_PROVIDER=supabase` and
   `ATABEH_SUPABASE_CUTOVER_APPROVED=2026-11-02`, while removing the freeze
   flag in the same release.
6. Verify `/api/health/database` reports only `{"ok":true}`, and test
   catalog, media, login, checkout, order history and stock deduction.
7. Retain the original database as a read-only recovery copy. Never roll back
   to it without first reconciling writes made after the Supabase cutover.

No flags are set by the draft PR; deploying the support code alone does
not migrate user traffic.
