# Atabeh: Cloudflare + Supabase staging (not Vercel)
 
## Current state
- Dedicated source branch: `migration/cloudflare-supabase`; leave `main` unchanged.
- Supabase project: `kvcyjmqdzxegtckfdpxv` (London, Free).
- Supabase migration `20261018141155_atabeh_store_initial_schema.sql` has been applied.
- Tables are empty until a verified transfer of existing Prisma Postgres records is performed.
- Cloudflare staging Worker: `atabeh-store-staging`.
- R2 binding: `PRODUCT_MEDIA`, bucket `atabeh-product-media`.

## Required access (never commit or paste credentials in chat)

In GitHub repo **Settings → Secrets and variables → Actions**, add:
1. `SUPABASE_DATABASE_URL`: Supabase **Transaction pooler** PostgreSQL URI, port 6543, TLS required, from Supabase → Connect.
2. `CLOUDFLARE_API_TOKEN`: limited token with permission to deploy Workers in the correct account.
3. `CLOUDFLARE_ACCOUNT_ID`: account ID shown in Cloudflare dashboard.

The GitHub Actions workflow `.github/workflows/cloudflare-supabase-staging.yml` validates OpenNext and deploys only the staging Worker. It does not deploy Vercel or change `atabeh.ps` DNS. Keep existing Cloudflare Worker secrets for email (Resend), the admin setup, and media. **The GitHub Actions database secret is a build-time input: also change the Cloudflare Worker `DATABASE_URL` secret to the Supabase pooler URI before treating the staging site as connected to Supabase.** The account app connection cannot set GitHub/Cloudflare secrets automatically.

## Copy the real data, not demonstration seed rows
The original Prisma Postgres database remains the source of truth until the data copy is verified.
Do not run `npm run seed`, `prisma migrate reset`, or `prisma db push --force-reset` on it.

1. Make a trusted, offline PostgreSQL dump of the source first.
2. For a one-time transfer to the **empty** Supabase destination, use the supplied `scripts/copy-postgres-to-supabase.mjs` in a secure local terminal.
3. Set `ATABEH_SOURCE_DATABASE_URL` to the old provider's direct PostgreSQL URL and `ATABEH_SUPABASE_SESSION_URL` to Supabase's **Session pooler** URL (port 5432).
4. Run `npm ci` and `node scripts/copy-postgres-to-supabase.mjs`.
5. The script rejects any nonempty destination table, copies in foreign-key order in a transaction, and verifies row counts before commit. It does not modify the original database.
6. Verify business data, admin login, order history, product stock, and media references manually before cutting over.

## Production go/no-go
- Staging product list and product detail pages work without 500 errors.
- Accounts, password hashing, and email registration work within Cloudflare Free CPU limits.
- Admin create/edit uploads and R2 reads work.
- Checkout total and inventory updates are atomic under simultaneous orders.
- Supabase data counts match the original database.
- Cloudflare, Supabase and R2 costs remain within free allowances.
- DNS and Vercel production are untouched until explicitly validated.

Prisma ORM is kept as a compatibility layer; Supabase hosts PostgreSQL. No need to migrate the schema to Cloudflare D1 or replace the checkout transaction engine.
