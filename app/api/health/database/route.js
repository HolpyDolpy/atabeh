import { prisma } from '../../../../lib/db';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(){
  try{
    await prisma.$queryRaw`SELECT 1`;
    let preview = false;
    try { preview = getCloudflareContext()?.env?.ATABEH_PREVIEW_MODE === '1'; } catch {}
    if (preview) {
      // Safe provider fingerprint (schema names only); reveal no credentials or personal data.
      const result = await prisma.$queryRaw`SELECT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='auth') AND EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='storage') AS is_supabase`;
      return Response.json({ok:true,database:'reachable',provider:result[0]?.is_supabase === true ? 'supabase' : 'other'});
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
