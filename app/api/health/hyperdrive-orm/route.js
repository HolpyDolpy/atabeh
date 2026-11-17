import { PrismaClient } from '../../../../generated/client/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Read-only check of the EXACT Prisma ORM / Hyperdrive path needed for the
// Supabase cutover. Does not change the current production DATABASE_URL.
export async function GET() {
  let prisma;
  try {
    const connectionString = getCloudflareContext()?.env?.HYPERDRIVE?.connectionString;
    if (!connectionString) return Response.json({ ok:false, ready:false }, { status:503, headers:{'cache-control':'no-store'} });
    prisma = new PrismaClient({ adapter:new PrismaPg({ connectionString }) });
    const fingerprint = await prisma.$queryRaw`SELECT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='auth') AND EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='storage') AS is_supabase`;
    if (fingerprint[0]?.is_supabase !== true) {
      return Response.json({ ok:false, ready:false, reason:'wrong-database' }, { status:503, headers:{'cache-control':'no-store'} });
    }
    const [products, orders] = await Promise.all([
      prisma.product.count(),
      prisma.order.count()
    ]);
    if (!Number.isInteger(products) || !Number.isInteger(orders)) throw Error('Invalid aggregate values');
    return Response.json({ ok:true, ready:true, backend:'supabase', prismaAdapter:true, catalogReadable:true, ordersReadable:true }, { headers:{'cache-control':'no-store'} });
  } catch (error) {
    console.error('Hyperdrive Prisma ORM preflight failed:', error?.code || error?.name || 'DatabaseError');
    return Response.json({ ok:false, ready:false, reason:'orm-failed' }, { status:503, headers:{'cache-control':'no-store'} });
  } finally {
    await prisma?.$disconnect().catch(() => {});
  }
}
