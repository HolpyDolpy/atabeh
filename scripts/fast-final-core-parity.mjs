import pg from 'pg';
import { readFileSync } from 'node:fs';

const ref='mqkslejuiuypqltoycmj';
const sourceUrl=new URL(process.env.SOURCE_URL||'');
const targetUrl=new URL(process.env.TARGET_URL||'');
if(sourceUrl.hostname!=='db.prisma.io'||!sourceUrl.password) throw Error('Source destination invalid');
if(!(targetUrl.hostname==='db.'+ref+'.supabase.co'||targetUrl.hostname.endsWith('.pooler.supabase.com'))||!targetUrl.password||!(targetUrl.username==='postgres'||targetUrl.username==='prisma'||targetUrl.username.endsWith('.'+ref)))throw Error('Supabase destination invalid');
const freeze=await fetch('https://atabeh.ps/api/checkout',{method:'POST',headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(16000)});
if(freeze.status!==503)throw Error('Maintenance freeze is not active: must not compare before cutover');
for(const p of ['sslmode','sslrootcert','sslcert','sslkey'])targetUrl.searchParams.delete(p);
const src=new pg.Client({connectionString:sourceUrl.toString(),connectionTimeoutMillis:9000,query_timeout:20000});
const dst=new pg.Client({connectionString:targetUrl.toString(),ssl:{ca:readFileSync(process.env.SUPABASE_CA_FILE,'utf8'),rejectUnauthorized:true},connectionTimeoutMillis:9000,query_timeout:20000});
const tables=[
['User',[]],['Category',['image']],['Product',['image','gallery']],['Variant',['image']],
['Order',[]],['OrderItem',[]],['EmailVerificationToken',[]],['PasswordResetToken',[]],['SiteSetting',[]]
];
function expression(table,excluded){
  if(table==='SiteSetting')return "(CASE WHEN t.key IN ('heroPoster','heroVideo','showcaseCards') THEN to_jsonb(t) - 'value' ELSE to_jsonb(t) END)::text";
  return '('+excluded.reduce((x,k)=>x+" - '"+k+"'",'to_jsonb(t)')+')::text';
}
async function check(client,table,excluded){
  const exp=expression(table,excluded);
  const q='SELECT count(*)::int AS n, md5(coalesce(string_agg(md5('+exp+'),\'\' ORDER BY t.id),\'\')) AS hash FROM public."'+table+'" t';
  const {rows}=await client.query(q);
  return rows[0];
}
try{
 await Promise.all([src.connect(),dst.connect()]);
 await src.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await dst.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 let bad=0;
 for(const [name,ex] of tables){
   const [s,d]=await Promise.all([check(src,name,ex),check(dst,name,ex)]);
   const ok=s.n===d.n&&s.hash===d.hash;
   console.log((ok?'MATCH ':'DIFF ')+name+' source='+s.n+' target='+d.n);
   if(!ok)bad++;
 }
 if(bad)throw Error('FINAL_CORE_PARITY_FAILED '+bad+' critical table(s) differ');
 console.log('FINAL_CORE_PARITY_PASS: 9/9 content digests and record counts match under verified checkout freeze');
}finally{
 await Promise.allSettled([src.query('ROLLBACK'),dst.query('ROLLBACK')]);
 await Promise.allSettled([src.end(),dst.end()]);
}
