# Atabeh: Prisma Postgres → Supabase PostgreSQL migration

**Status: PREPARATION ONLY. Do not switch Cloudflare DATABASE_URL until all checks pass.**
Current app: Next.js 15 / Cloudflare Workers / Prisma with PostgreSQL. Production branch: `migration/cloudflare-supabase`.
Existing tables include User, Session, PasswordResetToken, EmailVerificationToken, Product, Category, Variant, Order, OrderItem, SiteSetting and RateLimit. Preserve all users' password hashes; do **not** use Supabase Auth for this database-only migration.

## Stage 1 — Prepare destination
1. Create a **new and empty** Supabase project from https://supabase.com/dashboard (same or nearest region to current users).
2. Obtain **direct or session-pooler** connection for one-time migration. Do not put the password into chat, GitHub, logs or PowerShell command history. Securely set environment variables in your private terminal.
3. Install PostgreSQL client tools (pg_dump, pg_restore, psql) of a compatible major version. Verify source access. Avoid linking production Cloudflare to Supabase yet.
4. Verify source storage size fits destination capacity; source database may have embedded/legacy image blobs.

## Stage 2 — Backup and copy
1. Schedule a short maintenance/write-free window. A dump taken while orders are still accepted could miss later writes. Freeze checkout/admin writes before the FINAL dump/copy.
2. Make an encrypted private **custom-format** backup with pg_dump: `pg_dump --dbname="$SOURCE_DATABASE_URL" --format=custom --no-owner --no-acl --schema=public --file=atabeh-source.backup`. Keep this file outside the repo, encrypted.
3. On the **empty** Supabase destination, first establish application tables using the project's existing Prisma migrations or compatible schema, taking care not to replace Supabase internal schemas. Verify the Prisma migration history and existing source schema before using `prisma migrate deploy`.
4. Restore app data only: `pg_restore --dbname="$TARGET_DATABASE_URL" --data-only --schema=public --no-owner --no-acl --exit-on-error atabeh-source.backup`. This approach assumes the destination schema matches the source exactly and is empty. Check sequences/defaults, enums and extension dependencies in advance. Do not use `--clean` or `--create` against Supabase.
5. Compare per-table row counts (both databases), key relationships, product variants and stock values, last order, email-verification/reset tokens, and password hash data. Use a private read-only validation query; avoid exposing customer data.

## Stage 3 — Protect data and test
1. The app accesses PostgreSQL with Prisma, not the Supabase REST Data API. Apply `scripts/supabase/lockdown.sql` on the new project after testing database roles and grants; review Supabase schema exposure and disable public Data API access where possible. **Do not** publish `service_role` keys.
2. Test the application against a staging Worker, using only staging's `DATABASE_URL`. For Workers use Supabase's IPv4-compatible Supavisor pooler appropriate for serverless workloads; check Prisma prepared statements and pool mode. Direct/session connection is appropriate for migrations.
3. Verify registration and email verification, login, forgot/reset password, catalog listing, search, product variant configuration, stock decrement, checkout and repeated/concurrent orders. The checkout uses SERIALIZABLE transactions: verify database correctness.
4. Take another verified snapshot if production data changed during testing. Before cutover, stop new orders/admin writes, perform a final data synchronization, compare counts and key business values again. Keep original database intact.

## Stage 4 — Cutover + rollback
1. Update only the Cloudflare Worker production `DATABASE_URL` secret after tests. Deploy/restart the Worker, verify health and customer flows, and monitor logs. No GitHub secret needs to be committed.
2. Rollback: stop new writes, restore original Cloudflare secret, redeploy and verify. **Orders written to the new database after cutover will not appear in old database**; reconcile any new writes before rollback. Keep a record of cutover time.
3. Set up a tested automated backup/restore process. Supabase Free does not replace the need for regular backups and may pause with inactivity.

## Do not
- Do not paste connection strings or customer data in ChatGPT.
- Do not run `prisma db push --force-reset`, `pg_restore --clean` or destructive SQL on any database holding data.
- Do not drop the old database until production has been stable, monitored and backed up.

## Next access step
Connect the Supabase app in ChatGPT, then create an empty project. We can verify the destination schema and work through the transfer safely. The original Prisma Postgres connection must remain private and is not directly available to this connector.
