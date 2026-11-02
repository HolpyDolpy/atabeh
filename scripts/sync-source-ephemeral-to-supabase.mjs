// One-time cloud-only synchronization of ephemeral auth and rate-limit records.
// Source: existing production Prisma Postgres (read-only). Target: Supabase.
// No customer data, token hashes, or credentials are printed.
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const sourceUrl=process.env.SOURCE_URL||'';
const targetUrl=process.env.TARGET_URL||'';
const certPath=process.env.SUPABASE_CA_FILE||'';
const ref='mqkslejuiuypqltoycmj';
const src=new URL(sourceUrl), dst=new URL(targetUrl);
if(src.hostname!=='db.prisma.io'||!src.password)throw Error('Unexpected source');
if(!dst.password||!(dst.hostname==='db.'+ref+'.supabase.co' || dst.hostname.endsWith('.pooler.supabase.com')))throw Error('Unexpected target');
if(!(dst.username==='postgres'||dst.username==='prisma'||dst.username.endsWith('.'+ref)))throw Error('Unexpected target user');
if(!certPath)throw Error('Supabase CA missing');
for(const p of ['sslmode','sslrootcert','sslcert','sslkey'])dst.searchParams.delete(p);
const source=new pg.Client({connectionString:sourceUrl,connectionTimeoutMillis:12000,query_timeout:30000});
const dest=new pg.Client({connectionString:dst.toString(),ssl:{ca:readFileSync(certPath,'utf8'),rejectUnauthorized:true},connectionTimeoutMillis:12000,query_timeout:30000});
const specs=[
 {table:'Session',cols:['id','tokenHash','userId','expiresAt','createdAt','ipHash','userAgent']},
 {table:'RateLimit',cols:['id','key','count','resetAt','updatedAt']}
];
const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const qcols=cols=>cols.map(c=>'"'+c+'"').join(',');
async function rows(client,spec){
 return (await client.query('SELECT '+qcols(spec.cols)+' FROM public."'+spec.table+'" ORDER BY id')).rows;
}
let transaction=false;
try{
 await source.connect();
 await dest.connect();
 const original={};
 for(const spec of specs) original[spec.table]=await rows(source,spec);
 const initialCounts=specs.map(s=>s.table+'='+original[s.table].length);
 if(original.Session.length<2 || original.RateLimit.length<2)throw Error('Unexpected empty source, refusing sync');
 await dest.query('BEGIN');
 transaction=true;
 await dest.query("SET LOCAL statement_timeout='30s'");
 for(const spec of specs){
  const data=original[spec.table];
  const names=qcols(spec.cols);
  const placeholders=spec.cols.map((_,idx)=>'$'+(idx+1)).join(',');
  const updates=spec.cols.filter(x=>x!=='id').map(x=>'"'+x+'"=EXCLUDED."'+x+'"').join(',');
  const stmt='INSERT INTO public."'+spec.table+'" ('+names+') VALUES ('+placeholders+') ON CONFLICT (id) DO UPDATE SET '+updates;
  for(const row of data){
   await dest.query(stmt,spec.cols.map(c=>row[c]));
  }
  await dest.query('DELETE FROM public."'+spec.table+'" WHERE NOT (id=ANY($1::text[]))',[data.map(x=>x.id)]);
 }
 for(const spec of specs){
  const restored=await rows(dest,spec);
  if(restored.length!==original[spec.table].length||digest(restored)!==digest(original[spec.table]))throw Error('Target verification failed: '+spec.table);
 }
 for(const spec of specs){
  const sourceNow=await rows(source,spec);
  if(digest(sourceNow)!==digest(original[spec.table]))throw Error('Source changed during sync; abort and retry after write freeze');
 }
 await dest.query('COMMIT');
 transaction=false;
 console.log('SUPABASE_EPHEMERAL_SYNC_PASS '+initialCounts.join(',')+'; exact record content verified');
}catch(error){
 if(transaction)await dest.query('ROLLBACK').catch(()=>{});
 console.error('EPHEMERAL_SYNC_ABORTED '+(error?.code||error?.message||'unknown'));
 process.exitCode=2;
}finally{
 await source.end().catch(()=>{});
 await dest.end().catch(()=>{});
}
