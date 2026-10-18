import { prisma } from '../../../../lib/db';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(){
  try{
    await prisma.$queryRaw`SELECT 1`;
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
