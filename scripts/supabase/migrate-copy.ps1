# Atabeh database migration: local Windows backup and optional restore.
# IMPORTANT: Run on a trusted PC with PostgreSQL 17+ client tools installed.
# Neither connection URL, passwords nor customer data are written to GitHub.
# Default action creates source backup only. Explicit -Restore copies to the
# EMPTY Supabase destination. It NEVER switches the production Cloudflare URL.
[CmdletBinding()]
param(
  [switch]$Restore,
  [string]$BackupDirectory = (Join-Path $HOME 'Atabeh-Database-Backups')
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

foreach ($program in @('pg_dump','pg_restore','psql')) {
  if (-not (Get-Command $program -ErrorAction SilentlyContinue)) {
    throw "Required PostgreSQL client not found on PATH: $program. Install PostgreSQL 17 client tools first."
  }
}

function Read-SecretUrl([string]$Prompt) {
  $secret = Read-Host -Prompt $Prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

# libpq tools receive credentials using process environment rather than URL
# command line arguments (which can be exposed through process-list inspection).
function Invoke-WithDatabase([string]$Url, [scriptblock]$Action) {
  $uri = [System.Uri]::new($Url)
  if ($uri.Scheme -notin @('postgresql','postgres')) { throw 'Expected postgresql:// connection string' }
  $auth = $uri.UserInfo.Split(':',2)
  if ($auth.Length -ne 2) { throw 'Connection URL must include user and password' }
  $names = @('PGHOST','PGPORT','PGUSER','PGPASSWORD','PGDATABASE','PGSSLMODE')
  $previous = @{}
  foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
  try {
    $env:PGHOST = $uri.Host
    $env:PGPORT = [string]$(if ($uri.IsDefaultPort) { 5432 } else { $uri.Port })
    $env:PGUSER = [System.Uri]::UnescapeDataString($auth[0])
    $env:PGPASSWORD = [System.Uri]::UnescapeDataString($auth[1])
    $env:PGDATABASE = $uri.AbsolutePath.TrimStart('/')
    $env:PGSSLMODE = 'require'
    & $Action
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL command failed; no production connection was changed.' }
  }
  finally {
    foreach ($name in $names) {
      if ($null -eq $previous[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
      else { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
    }
  }
}

New-Item -ItemType Directory -Force -Path $BackupDirectory | Out-Null
$backupPath = Join-Path $BackupDirectory ('atabeh-source-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
$sourceUrl = Read-SecretUrl 'SOURCE Prisma Postgres connection URL (hidden)'
if ([string]::IsNullOrWhiteSpace($sourceUrl)) { throw 'Source URL missing' }
Write-Host 'Creating a private backup of public schema (including orders, users and stock)...'
Invoke-WithDatabase $sourceUrl {
  & pg_dump --format=custom --schema=public --no-owner --no-acl --file=$backupPath --verbose
}
if (-not (Test-Path $backupPath) -or (Get-Item $backupPath).Length -le 0) {
  throw 'Backup file missing or empty; stop migration.'
}
$hash = (Get-FileHash -Algorithm SHA256 -Path $backupPath).Hash
Write-Host "Source backup created: $backupPath"
Write-Host "SHA256: $hash"
Write-Host 'KEEP THE BACKUP PRIVATE. It contains account data and password hashes.'

if (-not $Restore) {
  Write-Host 'Backup-only mode complete. No data copied and Cloudflare unchanged.'
  return
}

# Supabase already contains the public schema. Remove the archive TOC items
# that would attempt to CREATE SCHEMA public (or comment it) on restore.
$tocPath = Join-Path $BackupDirectory ('atabeh-restore-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.toc')
$entries = & pg_restore --list $backupPath
if ($LASTEXITCODE -ne 0) { throw 'Unable to inspect backup contents' }
$entries | Where-Object {
  $_ -notmatch '^\d+;\s+\d+\s+\d+\s+SCHEMA\s+-\s+public(?:\s|$)' -and
  $_ -notmatch '^\d+;\s+\d+\s+\d+\s+COMMENT\s+-\s+SCHEMA\s+public(?:\s|$)'
} | Set-Content -Path $tocPath -Encoding UTF8
$targetUrl = Read-SecretUrl 'TARGET Supabase direct/session Postgres connection URL (hidden)'
if ([string]::IsNullOrWhiteSpace($targetUrl)) { throw 'Target URL missing' }
if ($sourceUrl -eq $targetUrl) { throw 'Source and target URL are identical. Refusing.' }
Write-Host 'Checking that target Supabase public schema has no application tables...'
Invoke-WithDatabase $targetUrl {
  $tableCount = & psql --no-psqlrc -v ON_ERROR_STOP=1 -t -A -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname='public';"
  if ($LASTEXITCODE -ne 0) { throw 'Destination connection failed' }
  if ([int]$tableCount.Trim() -ne 0) { throw 'Destination public schema is NOT empty; refusing to restore' }
}
$confirmation = Read-Host 'Type COPY to restore into this EMPTY Supabase project (does not switch production)'
if ($confirmation -cne 'COPY') { Write-Host 'Restore cancelled; backup retained'; return }
Write-Host 'Restoring schema and records into Supabase inside a single transaction...'
Invoke-WithDatabase $targetUrl {
  & pg_restore --dbname=$env:PGDATABASE --host=$env:PGHOST --port=$env:PGPORT --username=$env:PGUSER --use-list=$tocPath --no-owner --no-acl --no-comments --exit-on-error --single-transaction $backupPath
}
Write-Host 'Restore command completed. Next: independently verify table counts, roles, application login, checkout and RLS. DO NOT switch Cloudflare yet.'
