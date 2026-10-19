# Atabeh media migration — Cloudflare R2 (no production cutover)

All operations target `migration/cloudflare-supabase`. Do not alter Vercel `main` or `atabeh.ps` before cutover approval.

## Prerequisites

1. Verify a reliable `pg_dump` backup of original PostgreSQL, including `Product.gallery`, `Product.image`, `Variant.image`, `Category.image`, `SiteSetting`, and all order/customer records.
2. Copy all business data to Supabase first using `scripts/copy-postgres-to-supabase.mjs` (the destination must be empty and must match source row counts). No staging/demo rows are acceptable.
3. Use the **existing private** R2 bucket `atabeh-product-media` and an R2 S3 token limited to this bucket's object read/write permissions. Do not enable bucket public access, paid Images or Stream.
4. Run Node.js 22 with `npm ci` in a trusted local/CI environment outside Cloudflare Workers.

Set secrets as environment variables in your trusted environment (never commit or paste keys into GitHub/ChatGPT):

- `ATABEH_SOURCE_DATABASE_URL`: original PostgreSQL connection string (READ ONLY user if possible).
- `ATABEH_SUPABASE_SESSION_URL`: destination Supabase PostgreSQL session-pooler URL.
- `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: private R2 S3 API credentials.
- `R2_BUCKET_NAME`: `atabeh-product-media` (default).

## Dry run and safe apply

Run `node scripts/migrate-media-to-r2.mjs --limit 10` to enumerate up to 10 legacy media references (without printing media contents). It should fail if source and destination product counts differ.

After verifying the backup, set `ATABEH_MEDIA_BACKUP_CONFIRMED=YES`. Then run `node scripts/migrate-media-to-r2.mjs --apply --limit 10` for one controlled batch. Repeat as needed.

The script reads the old database, uploads original image/video bytes to R2, confirms length using HEAD and SHA-256 using GET, and *only then* replaces the old reference in **Supabase** using a compare-and-swap update. If the destination no longer matches the original reference, it aborts; it never deletes old media or updates the Vercel source.

Both existing data-URI images and publicly downloadable Vercel Blob media are handled, including product/category/variant images, hero media, galleries, and detail/showcase images. Unsupported or oversized files stop the batch for manual review.

## Verify

- Confirm R2 object count increases and object downloads via `/api/media/r2/images/migrated/...` return 200 with correct MIME type.
- Confirm videos can request `Range: bytes=0-1023` and receive 206 with `Content-Range`.
- Validate /shop, /sale, several /product/* pages, the admin panel, and checkout against the **Supabase target** only after switching *staging* `DATABASE_URL`.
- Check Cloudflare observability for `exceededCpu` (1102), `exceededMemory`, and unhandled exceptions, including cold navigations and client-side transitions.
- Keep the original Vercel PostgreSQL, media, and DNS intact until the source-vs-destination record counts and storefront behavior are verified.

## Known limitations

A completed build is not a completed migration. Staging cannot safely point at an empty Supabase database. Media migration requires verified original and destination PostgreSQL access plus R2 S3 credentials. The on-Worker admin migration endpoint remains a legacy fallback but should **not** be used for 40MB media or large batches because of the strict Workers Free CPU budget.
