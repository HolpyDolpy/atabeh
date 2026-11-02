# Atabeh Cloudflare + Supabase database activation

> Current as of November 2, 2026. This supersedes the historical, obsolete
> steps that referred to a different Supabase project or an empty database.

## Correct Supabase project
- Project: `atabeh`
- Project ref: `mqkslejuiuypqltoycmj`
- Region: London (eu-west-2)
- Current state: **ACTIVE_HEALTHY; data already populated**.
- Tables verified: 16 categories, 34 products, 156 variants,
  7 users, 2 orders, 2 order items, and other account/session/settings tables.
- Nine core business tables pass normalized full-content parity with the
  original Prisma Postgres database. Media URLs intentionally differ in some
  rows because images are gradually moving to Cloudflare R2.
- The original Prisma Postgres database remains preserved; the production
  Cloudflare Worker is NOT certified to be using Supabase yet.

## Correct migration method
- Continue to use Prisma ORM with `@prisma/adapter-pg`.
- After verifying that Hyperdrive ID `16e94a4bc64249148e3f837574248e5c`
  actually connects to Supabase, use its Worker `HYPERDRIVE.connectionString`
  as the application's PostgreSQL connection.
- Do not seed/reset or rerun the initial copy script against populated tables.
- Use `migration/supabase-cutover-ready-20261102` **draft PR #22** only
  when all cutover gates have passed.

See [SUPABASE_PRODUCTION_CUTOVER.md](./SUPABASE_PRODUCTION_CUTOVER.md)
for a complete validation checklist, precise safety requirements, and
rollback warnings.

## Cloud-runner access
GitHub Actions has verified source and Supabase database credentials for the
read-only parity audit, but **Cloudflare API credentials are not present** in
GitHub Actions. Cloudflare Git Builds is the existing deployer for
`migration/cloudflare-supabase`, which may serve the public domain `atabeh.ps`.

Never paste database passwords, service keys or Cloudflare API tokens into chat,
source control, public artifacts or client-side variables.
