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
    if (!connectionString) return Response.json({ ok:false }, { status:503, headers:{'cache-control':'no-store'} });
    prisma = new PrismaClient({ adapter:new PrismaPg({ connectionString }) });
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok:true }, { headers:{'cache-control':'no-store'} });
  } catch (error) {
    console.error('Hyperdrive Prisma ORM preflight failed:', error?.code || error?.name || 'DatabaseError');
    return Response.json({ ok:false }, { status:503, headers:{'cache-control':'no-store'} });
  } finally {
    await prisma?.$disconnect().catch(() => {});
  }
}
