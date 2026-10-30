# Atabeh one-time cloud database copy (GitHub Actions)

**Purpose:** Copy application database from Prisma Postgres to the EXISTING Supabase project without involving the operator's PC in the database transfer. The production Cloudflare Worker and its current PostgreSQL URL are NOT changed.

## Current verified state (2026-10-30)

- The encrypted cloud backup and one-time snapshot copy completed successfully.
- All 11 application tables match source-to-target by row count and full-row content digest. Latest read-only audit: GitHub Actions run `41020635202`.
- Supabase RLS is enabled on every public application table and public API roles have no table access.
- Prisma read, relation, transaction, and rollback smoke tests passed against Supabase.
- The Cloudflare migration branch includes Supabase CA verification and passes its Worker build and deployed-staging smoke suite at commit `c745f88295c6778afd34e0ca89c520e77b19f0fd`.
- Production still uses Prisma Postgres. No Cloudflare database secret has been switched.

## Required private GitHub Actions secrets

Open https://github.com/HolpyDolpy/atabeh/settings/secrets/actions → New repository secret. Add:

- `ATABEH_SOURCE_DATABASE_URL` = direct (pooling OFF) original Prisma Postgres URI from Prisma dashboard, host `db.prisma.io` port 5432.
- `ATABEH_SUPABASE_DATABASE_URL_V2` = Atabeh Supabase **Direct** URI or **Session pooler** URI on port 5432 using the dedicated `prisma` login. Project ref must be `mqkslejuiuypqltoycmj`; the pooler username is `prisma.mqkslejuiuypqltoycmj`. Never use transaction pooler port 6543 for dump/restore.
- `ATABEH_BACKUP_PASSPHRASE` = unique strong encryption passphrase you privately save somewhere secure. Required to decrypt the uploaded 7-day encrypted backup.

Never share the URLs, credentials, or passphrase in GitHub issues, commits, screenshots, workflow inputs, or chat. GitHub Actions secrets are not visible after saving.

## Run

1. Actions → **Atabeh one-time database migration** → **Run workflow**.
2. Select `main`, choose `backup_only` first. Launch and verify success, then download the encrypted artifact as a safety backup. It is useless without your secret encryption passphrase.
3. Confirm Supabase public schema is empty. Run again with `copy_snapshot`; enter `COPY_TO_EMPTY_SUPABASE` as confirmation.
4. GitHub runner validates URLs, requires exact target project ref, aborts if the destination already contains application objects, dumps source public schema/data, encrypts the backup, transactionally restores into Supabase, enables table RLS/revokes public API table access and compares all 11 application table row counts.
5. Compare relevant business checks separately: password hashes, user counts, orders, latest order number, variant stock, relationships, checkout login/reset flows. This is a **snapshot only**; source production may have accepted more orders after the dump.
6. Before eventual production cutover, briefly freeze checkout and admin writes, reconcile any delta, test staging Worker with Supabase and verify rollback. **Never repoint Cloudflare on the basis of row counts alone.**

## Staging and production cutover runbook

### Staging first

1. In the **atabeh-store-staging** Cloudflare Worker only, replace the encrypted `DATABASE_URL` secret with the verified Atabeh Supabase connection string. Do not alter production.
2. Redeploy the `migration/cloudflare-supabase` branch.
3. Run the full staging smoke suite and verify storefront pages, product relations, login/session reads, checkout rollback behavior, admin reads, cache behavior, and database health.
4. If any database or TLS check fails, immediately restore the previous staging `DATABASE_URL` and redeploy. Production remains unaffected.

### Production after staging passes

1. Briefly stop checkout and admin writes.
2. Run the read-only full-row parity audit again. Continue only on `PARITY PASS`.
3. Save the current production `DATABASE_URL` securely for rollback, then replace it with the verified Supabase URL and deploy.
4. Smoke-test public catalog reads, login/session flow, a rollback-only write transaction, checkout, admin order/product reads, and logs.
5. If a critical check fails, restore the previous production secret and redeploy before reopening writes.
6. After a stable observation window, remove the unused wrong GitHub secret, revoke the temporary Prisma source key, and later rotate the old source credential. These cleanup actions are intentionally deferred until rollback is no longer needed.

## Operational limitations

- A GitHub-hosted runner can reach public hosts, but IPv6 direct routing may fail. Use Supabase Session pooler port 5432 for the target when required. No local database connection is needed.
- Source password should be rotated after exposed screenshots/chat. Do not revoke the active Cloudflare credential without updating its secret.
- Destination requires an EMPTY public application schema. Supabase internal auth/storage tables remain untouched.
- Backup contains private customer data and salted password hashes. The only uploaded artifact is OpenSSL AES-256 encrypted; it automatically expires in 7 days, but save a protected local/offsite backup according to your data retention plan.
- Database changes after the snapshot are **not synchronized** automatically. Running the workflow again refuses to overwrite nonempty Supabase. A final delta strategy is mandatory before switching production.
- Do not merge this workflow into `migration/cloudflare-supabase` or change application code to execute a database copy. Store migration automation on GitHub's default branch so the manual workflow appears in Actions.
