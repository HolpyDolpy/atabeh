import { prisma } from '../../../../lib/db';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request){
  try{
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ok:true},{headers:{'cache-control':'no-store'}});
  }catch(error){
    console.error('Database health check failed:',error);
    return Response.json({ok:false},{status:503,headers:{'cache-control':'no-store'}});
  }
}
