#!/usr/bin/env bash
# One-time Atabeh PostgreSQL copy, designed for an ephemeral GitHub-hosted runner.
# Never modifies Cloudflare secrets or deletes/overwrites the existing source.
set -Eeuo pipefail
umask 077

: "${RUNNER_TEMP:?Requires GitHub Actions RUNNER_TEMP}"
: "${ATABEH_SOURCE_DATABASE_URL:?Missing GitHub secret ATABEH_SOURCE_DATABASE_URL}"
: "${ATABEH_BACKUP_PASSPHRASE:?Missing GitHub secret ATABEH_BACKUP_PASSPHRASE}"
: "${MIGRATION_MODE:?Missing migration mode}"

# Validate source and target without ever writing their credentials to logs.
python3 - <<'PY'
import os
from urllib.parse import urlsplit, unquote

source = urlsplit(os.environ["ATABEH_SOURCE_DATABASE_URL"])
if source.scheme not in ("postgres", "postgresql") or source.hostname != "db.prisma.io" or not source.password:
    raise SystemExit("Source must be a direct db.prisma.io PostgreSQL connection, with a password.")
if source.port != 5432:
    raise SystemExit("Source PostgreSQL connection must use port 5432.")
mode = os.environ["MIGRATION_MODE"]
if mode not in ("backup_only", "copy_snapshot"):
    raise SystemExit("Unsupported migration mode.")
if mode == "copy_snapshot":
    raw = os.environ.get("ATABEH_SUPABASE_DATABASE_URL", "")
    if not raw:
        raise SystemExit("Missing GitHub secret ATABEH_SUPABASE_DATABASE_URL.")
    target = urlsplit(raw)
    ref = "mqkslejuiuypqltoycmj"
    target_user = unquote(target.username or "")
    direct = target.hostname == "db." + ref + ".supabase.co" and target_user in ("postgres", "prisma")
    pooler = (target.hostname or "").endswith(".pooler.supabase.com") and target_user in ("postgres." + ref, "prisma." + ref)
    if target.scheme not in ("postgres", "postgresql") or not target.password or target.port != 5432 or not (direct or pooler):
        raise SystemExit(
            "Target connection validation failed "
            f"(scheme={target.scheme!r}, host={target.hostname!r}, user={target_user!r}, "
            f"port={target.port!r}, has_password={bool(target.password)!r})."
        )
    if target.hostname == source.hostname:
        raise SystemExit("Source and target must differ.")
    if os.environ.get("MIGRATION_CONFIRM") != "COPY_TO_EMPTY_SUPABASE":
        raise SystemExit("To import a snapshot, type COPY_TO_EMPTY_SUPABASE in the workflow confirmation input.")
print("Connection syntax and destination project reference validated (credentials hidden).")
PY

WORK_DIR="$RUNNER_TEMP/atabeh-migration-work"
ARTIFACT_DIR="$RUNNER_TEMP/atabeh-migration-encrypted"
mkdir -p "$WORK_DIR" "$ARTIFACT_DIR"
chmod 700 "$WORK_DIR" "$ARTIFACT_DIR"
# Docker Postgres 18 client supports older PostgreSQL servers, with the same
# commands on each GitHub runner regardless of installed Ubuntu client version.
docker_pg() {
  docker run --rm --network host \
    --env ATABEH_SOURCE_DATABASE_URL \
    --env ATABEH_SUPABASE_DATABASE_URL \
    --env ATABEH_COUNTS_SQL \
    --mount "type=bind,src=$WORK_DIR,dst=/work" \
    postgres:18 "$@"
}

echo "Checking source PostgreSQL access..."
docker_pg bash -ec 'psql --no-psqlrc -X -v ON_ERROR_STOP=1 -At --dbname="$ATABEH_SOURCE_DATABASE_URL" -c "SELECT 1;"' >/dev/null
# Do not publish host/user/password, even with diagnostic output.
echo "Source connection successful."

if [[ "$MIGRATION_MODE" == "copy_snapshot" ]]; then
  echo "Checking destination before taking a backup..."
  cat > "$WORK_DIR/destination-check.sql" <<'SQL'
SELECT (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f'))
     + (SELECT count(*) FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
         WHERE n.nspname='public' AND t.typtype='e');
SQL
  target_objects=$(docker_pg bash -ec 'psql --no-psqlrc -X -v ON_ERROR_STOP=1 -At --dbname="$ATABEH_SUPABASE_DATABASE_URL" -f /work/destination-check.sql')
  if [[ "$target_objects" != "0" ]]; then
    echo "REFUSING COPY: Supabase public schema contains $target_objects objects. Existing data will not be overwritten."
    exit 1
  fi
  echo "Supabase public schema is empty."
fi

echo "Backing up source public schema and all application records..."
docker_pg bash -ec 'pg_dump --dbname="$ATABEH_SOURCE_DATABASE_URL" --format=custom --schema=public --no-owner --no-acl --no-subscriptions --file=/work/source.dump'
test -s "$WORK_DIR/source.dump" || { echo "Source backup missing/empty"; exit 1; }
docker_pg bash -ec 'pg_restore --list /work/source.dump >/work/archive.list'
sha256sum "$WORK_DIR/source.dump" | cut -d ' ' -f1 > "$WORK_DIR/backup.sha256"

# Encrypt the source snapshot before upload to GitHub Actions artifacts.
echo "Encrypting source backup for short-lived private artifact storage..."
openssl enc -aes-256-cbc -pbkdf2 -iter 250000 -salt \
  -in "$WORK_DIR/source.dump" \
  -out "$ARTIFACT_DIR/atabeh-source-backup.enc" \
  -pass env:ATABEH_BACKUP_PASSPHRASE
test -s "$ARTIFACT_DIR/atabeh-source-backup.enc"
echo "Encrypted backup created. No plaintext database backup will be uploaded."

if [[ "$MIGRATION_MODE" == "backup_only" ]]; then
  echo "BACKUP COMPLETE. Original store unchanged; nothing imported to Supabase."
  exit 0
fi

# The destination already has Supabase's public schema. Avoid creating the
# schema a second time; preserve all actual application objects and data.
awk '
  /^[0-9]+;/ && / SCHEMA - public( |$)/ { next }
  /^[0-9]+;/ && / COMMENT - SCHEMA public( |$)/ { next }
  { print }
' "$WORK_DIR/archive.list" > "$WORK_DIR/restore.list"

echo "Restoring schema and records to the EMPTY Supabase database (transactional)..."
docker_pg bash -ec 'pg_restore --dbname="$ATABEH_SUPABASE_DATABASE_URL" --use-list=/work/restore.list --no-owner --no-acl --no-comments --single-transaction --exit-on-error /work/source.dump'

# This app uses Prisma server-side PostgreSQL, not Supabase's public Data API.
# Protect sensitive account/order tables from API roles immediately.
cat > "$WORK_DIR/lockdown.sql" <<'SQL'
BEGIN;
DO $security$
DECLARE r record;
BEGIN
  FOR r IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname='public'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', r.schemaname, r.tablename);
  END LOOP;
END
$security$;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated, service_role, PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, service_role, PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated, service_role, PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role, PUBLIC;
COMMIT;
SQL
echo "Enabling RLS and revoking public API permissions..."
docker_pg bash -ec 'psql --no-psqlrc -X -v ON_ERROR_STOP=1 --dbname="$ATABEH_SUPABASE_DATABASE_URL" --file=/work/lockdown.sql' >/dev/null

# Compare aggregate counts only. Never output emails, names, password hashes,
# orders or other customer data to the GitHub Actions logs.
counts_sql='SELECT table_name, row_count FROM (
 SELECT '\''User'\'' AS table_name, COUNT(*) AS row_count FROM public."User"
 UNION ALL SELECT '\''Category'\'', COUNT(*) FROM public."Category"
 UNION ALL SELECT '\''Product'\'', COUNT(*) FROM public."Product"
 UNION ALL SELECT '\''Variant'\'', COUNT(*) FROM public."Variant"
 UNION ALL SELECT '\''Order'\'', COUNT(*) FROM public."Order"
 UNION ALL SELECT '\''OrderItem'\'', COUNT(*) FROM public."OrderItem"
 UNION ALL SELECT '\''Session'\'', COUNT(*) FROM public."Session"
 UNION ALL SELECT '\''EmailVerificationToken'\'', COUNT(*) FROM public."EmailVerificationToken"
 UNION ALL SELECT '\''PasswordResetToken'\'', COUNT(*) FROM public."PasswordResetToken"
 UNION ALL SELECT '\''RateLimit'\'', COUNT(*) FROM public."RateLimit"
 UNION ALL SELECT '\''SiteSetting'\'', COUNT(*) FROM public."SiteSetting"
 ) AS counts ORDER BY table_name;'
export ATABEH_COUNTS_SQL="$counts_sql"
echo "Comparing source and destination row counts..."
docker_pg bash -ec 'psql --no-psqlrc -X -v ON_ERROR_STOP=1 -At -F "|" --dbname="$ATABEH_SOURCE_DATABASE_URL" -c "$ATABEH_COUNTS_SQL"' \
  > "$WORK_DIR/source-counts.txt"
docker_pg bash -ec 'psql --no-psqlrc -X -v ON_ERROR_STOP=1 -At -F "|" --dbname="$ATABEH_SUPABASE_DATABASE_URL" -c "$ATABEH_COUNTS_SQL"' \
  > "$WORK_DIR/destination-counts.txt"
if ! diff -u "$WORK_DIR/source-counts.txt" "$WORK_DIR/destination-counts.txt"; then
  echo "TABLE COUNTS DIFFER. Do not switch production; investigate source writes or restore discrepancy."
  exit 1
fi
echo "All 11 application table counts match. This is only a point-in-time snapshot."
echo "COPY COMPLETE — no Cloudflare secrets or production traffic changed."
