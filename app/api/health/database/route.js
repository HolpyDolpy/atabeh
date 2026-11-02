import { prisma } from '../../../../lib/db';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request){
  try{
    await prisma.$queryRaw`SELECT 1`;
    // Read-only, opt-in provider fingerprint for verifying the cloud migration.
    // No database credentials, hostnames, customer data, or SQL results are exposed.
    if (new URL(request.url).searchParams.get('backend') === '1') {
      const rows = await prisma.$queryRaw`SELECT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='auth') AND EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='storage') AS is_supabase`;
      return Response.json({ok:true,database:'reachable',provider:rows[0]?.is_supabase === true ? 'supabase' : 'other'});
    }
    return Response.json({ok:true,database:'reachable'});
  }catch(error){
    console.error('Database health check failed:',error);
    return Response.json({
      ok:false,
      database:'unreachable',
      error:{name:error?.name||'DatabaseError',code:error?.code||null}
    },{status:503});
  }
}
