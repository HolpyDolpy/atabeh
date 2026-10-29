# Atabeh one-time cloud database copy (GitHub Actions)

**Purpose:** Copy application database from Prisma Postgres to the EXISTING empty Supabase project without involving the operator's PC in the database transfer. The production Cloudflare Worker and its current PostgreSQL URL are NOT changed.

## Required private GitHub Actions secrets

Open https://github.com/HolpyDolpy/atabeh/settings/secrets/actions → New repository secret. Add:

- `ATABEH_SOURCE_DATABASE_URL` = direct (pooling OFF) original Prisma Postgres URI from Prisma dashboard, host `db.prisma.io` port 5432.
- `ATABEH_SUPABASE_DATABASE_URL` = Atabeh Supabase **Direct** URI or **Session pooler** URI on port 5432 using the dedicated `prisma` login. Project ref must be `mqkslejuiuypqltoycmj`; the pooler username is `prisma.mqkslejuiuypqltoycmj`. Never use transaction pooler port 6543 for dump/restore.
- `ATABEH_BACKUP_PASSPHRASE` = unique strong encryption passphrase you privately save somewhere secure. Required to decrypt the uploaded 7-day encrypted backup.

Never share the URLs, credentials, or passphrase in GitHub issues, commits, screenshots, workflow inputs, or chat. GitHub Actions secrets are not visible after saving.

## Run

1. Actions → **Atabeh one-time database migration** → **Run workflow**.
2. Select `main`, choose `backup_only` first. Launch and verify success, then download the encrypted artifact as a safety backup. It is useless without your secret encryption passphrase.
3. Confirm Supabase public schema is empty. Run again with `copy_snapshot`; enter `COPY_TO_EMPTY_SUPABASE` as confirmation.
4. GitHub runner validates URLs, requires exact target project ref, aborts if the destination already contains application objects, dumps source public schema/data, encrypts the backup, transactionally restores into Supabase, enables table RLS/revokes public API table access and compares all 11 application table row counts.
5. Compare relevant business checks separately: password hashes, user counts, orders, latest order number, variant stock, relationships, checkout login/reset flows. This is a **snapshot only**; source production may have accepted more orders after the dump.
6. Before eventual production cutover, briefly freeze checkout and admin writes, reconcile any delta, test staging Worker with Supabase and verify rollback. **Never repoint Cloudflare on the basis of row counts alone.**

## Operational limitations

- A GitHub-hosted runner can reach public hosts, but IPv6 direct routing may fail. Use Supabase Session pooler port 5432 for the target when required. No local database connection is needed.
- Source password should be rotated after exposed screenshots/chat. Do not revoke the active Cloudflare credential without updating its secret.
- Destination requires an EMPTY public application schema. Supabase internal auth/storage tables remain untouched.
- Backup contains private customer data and salted password hashes. The only uploaded artifact is OpenSSL AES-256 encrypted; it automatically expires in 7 days, but save a protected local/offsite backup according to your data retention plan.
- Database changes after the snapshot are **not synchronized** automatically. Running the workflow again refuses to overwrite nonempty Supabase. A final delta strategy is mandatory before switching production.
- Do not merge this workflow into `migration/cloudflare-supabase` or change application code to execute a database copy. Store migration automation on GitHub's default branch so the manual workflow appears in Actions.
