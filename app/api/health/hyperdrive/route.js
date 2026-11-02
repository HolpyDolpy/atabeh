import pg from 'pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// This endpoint only checks the separately bound Hyperdrive destination.
// The live storefront continues using its unchanged DATABASE_URL.
export async function GET() {
  let client;
  try {
    const connectionString = getCloudflareContext()?.env?.HYPERDRIVE?.connectionString;
    if (!connectionString) {
      return Response.json({ ok: false, backend: 'unbound' }, { status: 503, headers: { 'cache-control': 'no-store' } });
    }
    client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000 });
    await client.connect();
    const { rows } = await client.query(
      "SELECT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='auth') AND EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='storage') AS is_supabase"
    );
    return Response.json(
      { ok: true, backend: rows[0]?.is_supabase === true ? 'supabase' : 'other' },
      { headers: { 'cache-control': 'no-store' } }
    );
  } catch (error) {
    console.error('Read-only Hyperdrive probe failed:', error?.code || 'DATABASE_ERROR');
    return Response.json({ ok: false, backend: 'unreachable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  } finally {
    await client?.end().catch(() => {});
  }
}
