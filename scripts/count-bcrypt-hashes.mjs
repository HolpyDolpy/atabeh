import pg from 'pg';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '@prisma/client';

const connectionString=process.env.DATABASE_URL;
if(!connectionString)throw new Error('DATABASE_URL is required');
const pool=new pg.Pool({connectionString,max:1});
const prisma=new PrismaClient({adapter:new PrismaPg(pool)});
try{
  const [bcrypt,total]=await Promise.all([
    prisma.user.count({where:{passwordHash:{startsWith:'$2'}}}),
    prisma.user.count()
  ]);
  console.log(JSON.stringify({bcrypt,total,pbkdf2OrOther:total-bcrypt},null,2));
}finally{
  await prisma.$disconnect();
  await pool.end();
}
