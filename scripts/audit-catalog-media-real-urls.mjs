// Check real versioned media paths from Supabase. Read-only.
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { legacyVersion, isLegacyMedia } from '../lib/legacyMediaKeys.js';

const preview = process.env.ATABEH_MEDIA_AUDIT_PRIMARY === 'production'
  ? 'https://atabeh.ps'
  : 'https://migration-cloudflare-supabase-preview-v4-atabeh-store-staging.atabeh-royal-carpet-store.workers.dev';
const live = 'https://atabeh.ps';
const ref = 'mqkslejuiuypqltoycmj';
const u = new URL(process.env.TARGET_URL || '');
if (!(u.hostname.endsWith('.pooler.supabase.com') || u.hostname === 'db.' + ref + '.supabase.co')) throw Error('Unapproved destination');
if (!(u.username.endsWith('.' + ref) || ['postgres','prisma'].includes(u.username))) throw Error('Unapproved destination username');
if (!process.env.SUPABASE_CA_FILE) throw Error('Missing official CA');
for (const k of ['sslmode','sslrootcert','sslcert','sslkey']) u.searchParams.delete(k);
const client = new pg.Client({
 connectionString:u.toString(),
 ssl:{ca:readFileSync(process.env.SUPABASE_CA_FILE,'utf8'),rejectUnauthorized:true},
 connectionTimeoutMillis:9000,query_timeout:30000
});
const items=new Map();
function push(type,id,source,updatedAt){
 if(typeof source!=='string')return;
 const value=source.trim();
 let path;
 if(value.startsWith('/api/media/r2/'))path=value;
 else if(isLegacyMedia(value))path='/api/media/'+type+'/'+encodeURIComponent(id)+'?v='+legacyVersion(value,updatedAt);
 if(path)items.set(path,{type,mode:path.startsWith('/api/media/r2/')?'r2':'legacy'});
}
try{
 await client.connect();
 const sql=[
  'SELECT \'category\' AS typ,id,image,NULL::timestamptz AS updated FROM public."Category" WHERE active',
  'UNION ALL SELECT \'product\',id,image,"updatedAt" FROM public."Product" WHERE active',
  'UNION ALL SELECT \'variant\',v.id,v.image,v."updatedAt" FROM public."Variant" v JOIN public."Product" p ON p.id=v."productId" WHERE v.active AND p.active'
 ].join(' ');
 const {rows}=await client.query(sql);
 for(const row of rows)push(row.typ,row.id,row.image,row.updated);
 const galleries=await client.query('SELECT id,gallery,"updatedAt" FROM public."Product" WHERE active');
 for(const product of galleries.rows){
  for(const [idx,entry] of (product.gallery||[]).entries()){
   let source=entry,type='gallery';
   if(entry?.startsWith('__ATB_DETAIL__')){
    type='detail';
    try{source=JSON.parse(entry.slice('__ATB_DETAIL__'.length)).image}catch{source=''}
   }
   push(type,product.id+':'+idx,source,product.updatedAt);
  }
 }
 const setting=await client.query('SELECT "key",value FROM public."SiteSetting" WHERE "key" IN (\'heroPoster\',\'heroVideo\')');
 for(const s of setting.rows)push('site',s.key,s.value,null);
}finally{await client.end()}
const all=[...items.entries()];
const counts={total:all.length,r2:0,legacy:0,previewOK:0,previewFail:0,liveOKForFailures:0,liveFailForFailures:0,problems:{}};
for(const [,meta] of all)counts[meta.mode]++;
async function head(host,path){
 try{
  const r=await fetch(host+path,{method:'HEAD',redirect:'follow',signal:AbortSignal.timeout(10000),headers:{'user-agent':'Atabeh-RealMedia-ReadOnly-Checker/2.0'}});
  return {ok:r.status===200&&/^(image|video)\//i.test(r.headers.get('content-type')||''),status:r.status};
 }catch(e){return{ok:false,status:String(e?.name||'request-error')}}
}
let cursor=0;
async function worker(){
 while(cursor<all.length){
  const [path,meta]=all[cursor++];
  const result=await head(preview,path);
  if(result.ok)counts.previewOK++;
  else{
   counts.previewFail++;
   const prod=await head(live,path);
   if(prod.ok)counts.liveOKForFailures++;else counts.liveFailForFailures++;
   const key=meta.type+':'+meta.mode+':preview='+result.status+':production='+prod.status;
   counts.problems[key]=(counts.problems[key]||0)+1;
  }
 }
}
await Promise.all(Array.from({length:8},()=>worker()));
console.log('REAL_VERSIONED_MEDIA_AUDIT '+JSON.stringify(counts));
if(counts.previewFail>0)process.exitCode=2;
