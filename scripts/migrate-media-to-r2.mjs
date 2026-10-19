// Copy old media from the original Atabeh PostgreSQL database to private R2.
// Write URLs ONLY to the already-copied Supabase destination, never Vercel.
// Default: dry-run. --apply requires an explicit backup confirmation.
// Uses existing pg dependency and Node 22 standard crypto/fetch (no paid APIs).
import pg from 'pg';
import { createHash, createHmac } from 'node:crypto';

const apply=process.argv.includes('--apply');
const index=process.argv.indexOf('--limit');
const limit=index>=0?Number(process.argv[index+1]):10;
if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error('--limit must be between 1 and 50');
if(apply&&process.env.ATABEH_MEDIA_BACKUP_CONFIRMED!=='YES')throw Error('Backup required: set ATABEH_MEDIA_BACKUP_CONFIRMED=YES after taking a verified source backup.');
const sourceUrl=process.env.ATABEH_SOURCE_DATABASE_URL;
const targetUrl=process.env.ATABEH_SUPABASE_SESSION_URL;
if(!sourceUrl||!targetUrl)throw Error('Set source and Supabase database URLs in local environment.');
if(new URL(sourceUrl).hostname===new URL(targetUrl).hostname)throw Error('Source and destination database hosts must differ.');
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const keyId=process.env.R2_ACCESS_KEY_ID;
const secret=process.env.R2_SECRET_ACCESS_KEY;
const bucket=process.env.R2_BUCKET_NAME||'atabeh-product-media';
if(apply&&(!account||!keyId||!secret))throw Error('Provide R2 S3 access credentials only through environment variables.');
if(!/^[a-z0-9-]{3,63}$/.test(bucket))throw Error('Invalid R2 bucket name.');
const endpoint=account?'https://'+account+'.r2.cloudflarestorage.com':'';
const hash=data=>createHash('sha256').update(data).digest('hex');
const hmac=(secret,data)=>createHmac('sha256',secret).update(data).digest();
const tableQuote=s=>'"'+s.replaceAll('"','""')+'"';
const isEmbedded=s=>/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(s||'');
const isBlob=s=>{try{const h=new URL(s).hostname.toLowerCase();return h==='blob.vercel-storage.com'||h.endsWith('.blob.vercel-storage.com')}catch{return false}};
const old=s=>isEmbedded(s)||isBlob(s);
const imgType={png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg',webp:'image/webp'};
const extensions={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
const source=new pg.Client({connectionString:sourceUrl,connectionTimeoutMillis:15000});
const target=new pg.Client({connectionString:targetUrl,connectionTimeoutMillis:15000});

function awsRequest(method,objectKey,body,contentType){
  const date=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const day=date.slice(0,8);
  const host=account+'.r2.cloudflarestorage.com';
  const path='/'+[bucket,...objectKey.split('/')].map(encodeURIComponent).join('/');
  const payloadHash=hash(body||Buffer.alloc(0));
  const headers={'host':host,'x-amz-content-sha256':payloadHash,'x-amz-date':date};
  if(contentType)headers['content-type']=contentType;
  const headerNames=Object.keys(headers).sort();
  const canonicalHeaders=headerNames.map(k=>k+':'+headers[k].trim()+'\n').join('');
  const signedHeaders=headerNames.join(';');
  const scope=day+'/auto/s3/aws4_request';
  const requestHash=hash(method+'\n'+path+'\n\n'+canonicalHeaders+'\n'+signedHeaders+'\n'+payloadHash);
  const toSign='AWS4-HMAC-SHA256\n'+date+'\n'+scope+'\n'+requestHash;
  let signatureKey=hmac('AWS4'+secret,day);
  signatureKey=hmac(signatureKey,'auto');signatureKey=hmac(signatureKey,'s3');
  signatureKey=hmac(signatureKey,'aws4_request');
  headers.authorization='AWS4-HMAC-SHA256 Credential='+keyId+'/'+scope+', SignedHeaders='+signedHeaders+', Signature='+hmac(signatureKey,toSign).toString('hex');
  delete headers.host; // fetch sets this automatically
  return {url:endpoint+path,options:{method,headers,...(body?{body}:{})}};
}
async function r2Call(method,key,body,type){
  const {url,options}=awsRequest(method,key,body,type);
  const response=await fetch(url,options);
  if(!response.ok)throw Error('R2 '+method+' HTTP '+response.status+' for key '+key);
  return response;
}
async function load(sourceValue){
  if(isEmbedded(sourceValue)){
    const match=sourceValue.match(/^data:image\/(png|jpeg|jpg|webp);base64,([\s\S]*)$/i);
    if(!match)throw Error('Invalid embedded image');
    const type=imgType[match[1].toLowerCase()];
    const bytes=Buffer.from(match[2],'base64');
    return {bytes,type};
  }
  if(!isBlob(sourceValue))throw Error('Unsupported source media');
  const response=await fetch(sourceValue,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('Original media download HTTP '+response.status);
  const size=Number(response.headers.get('content-length')||0);
  if(size>40*1024*1024)throw Error('Original media exceeds 40MB');
  const type=(response.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!extensions[type])throw Error('Unsupported content type '+type);
  return {bytes:Buffer.from(await response.arrayBuffer()),type};
}
async function store(value){
  const {bytes,type}=await load(value);
  if(!bytes.length||bytes.length>40*1024*1024)throw Error('Media must be 1B to 40MB');
  const sha=hash(bytes);
  const key=(type.startsWith('video/')?'homepage/migrated/':'images/migrated/')+sha+'.'+extensions[type];
  // The expected URL is served by the existing private R2 Worker binding.
  const url='/api/media/r2/'+key;
  await r2Call('PUT',key,bytes,type);
  const head=await r2Call('HEAD',key);
  if(Number(head.headers.get('content-length'))!==bytes.length)throw Error('R2 length verification failed');
  const fetched=await r2Call('GET',key);
  if(hash(Buffer.from(await fetched.arrayBuffer()))!==sha)throw Error('R2 checksum verification failed');
  return {url,sha,size:bytes.length};
}
async function collect(){
  const candidates=[];
  for(const table of ['Category','Product','Variant']){
    const fields=table==='Product'?'id,image,gallery':'id,image';
    const {rows}=await source.query('SELECT '+fields+' FROM public.'+tableQuote(table)+' ORDER BY id');
    for(const row of rows){
      if(old(row.image))candidates.push({table,id:row.id,field:'image',original:row.image});
      if(table==='Product'&&Array.isArray(row.gallery)){
        row.gallery.forEach((item,i)=>{
          if(old(item))candidates.push({table,id:row.id,field:'gallery',index:i,original:item});
          else if(typeof item==='string'&&item.startsWith('__ATB_DETAIL__')){
            try{const data=JSON.parse(item.slice('__ATB_DETAIL__'.length));
              if(old(data.image))candidates.push({table,id:row.id,field:'detail',index:i,original:data.image});
            }catch{}
          }
        });
      }
    }
  }
  const settings=(await source.query('SELECT "key",value FROM public."SiteSetting" WHERE "key" IN ($1,$2,$3)',['heroVideo','heroPoster','showcaseCards'])).rows;
  for(const setting of settings){
    if(old(setting.value))candidates.push({table:'SiteSetting',id:setting.key,field:'value',original:setting.value});
    if(setting.key==='showcaseCards')try{
      const cards=JSON.parse(setting.value);
      if(Array.isArray(cards))cards.forEach((card,i)=>{
        if(old(card?.image))candidates.push({table:'SiteSetting',id:setting.key,field:'showcase',index:i,original:card.image});
      });
    }catch{}
  }
  return candidates;
}
async function replace(candidate,url){
  const {table,id,field,index,original}=candidate;
  const name=table==='SiteSetting'?'key':'id';
  const column=field==='gallery'||field==='detail'?'gallery':'value';
  if(field==='image'||field==='value'){
    const col=field==='image'?'image':'value';
    const result=await target.query('UPDATE public.'+tableQuote(table)+' SET '+tableQuote(col)+'=$1 WHERE '+tableQuote(name)+'=$2 AND '+tableQuote(col)+'=$3',[url,id,original]);
    if(result.rowCount===1)return 'updated';
    const current=(await target.query('SELECT '+tableQuote(col)+' FROM public.'+tableQuote(table)+' WHERE '+tableQuote(name)+'=$1',[id])).rows[0];
    if(!current)throw Error('Target missing '+table+'/'+id+'. Copy all store data to Supabase first.');
    if(String(current[col]||'').startsWith('/api/media/r2/'))return 'already migrated';
    throw Error('Target value differs from source; refusing overwrite on '+table+'/'+id);
  }
  const col=field==='showcase'?'value':'gallery';
  const row=(await target.query('SELECT '+tableQuote(col)+' FROM public.'+tableQuote(table)+' WHERE '+tableQuote(name)+'=$1',[id])).rows[0];
  if(!row)throw Error('Target missing '+table+'/'+id+'. Copy all store data to Supabase first.');
  const current=row[col],value=field==='showcase'?JSON.parse(current||'[]'):current;
  if(!Array.isArray(value)||index>=value.length)throw Error('Target media list differs from source');
  let prev;
  if(field==='detail'){
    const part=value[index];if(typeof part!=='string'||!part.startsWith('__ATB_DETAIL__'))throw Error('Target detail missing');
    const payload=JSON.parse(part.slice('__ATB_DETAIL__'.length));prev=payload.image;
    if(prev===original)value[index]='__ATB_DETAIL__'+JSON.stringify({...payload,image:url});
  }else if(field==='showcase'){
    prev=value[index]?.image;if(prev===original)value[index]={...value[index],image:url};
  }else{prev=value[index];if(prev===original)value[index]=url;}
  if(prev!==original){
    if(String(prev||'').startsWith('/api/media/r2/'))return 'already migrated';
    throw Error('Target media entry differs from original');
  }
  const updated=field==='showcase'?JSON.stringify(value):value;
  const changed=await target.query('UPDATE public.'+tableQuote(table)+' SET '+tableQuote(col)+'=$1 WHERE '+tableQuote(name)+'=$2 AND '+tableQuote(col)+'=$3',[updated,id,current]);
  if(changed.rowCount!==1)throw Error('Target changed concurrently; retry after reviewing');
  return 'updated';
}
await source.connect();await target.connect();
try{
  // Refuse an empty/unpopulated target. The data copy is a prerequisite.
  const src=(await source.query('SELECT COUNT(*)::int AS total FROM public."Product"')).rows[0].total;
  const dest=(await target.query('SELECT COUNT(*)::int AS total FROM public."Product"')).rows[0].total;
  if(src!==dest)throw Error('Product count mismatch: original '+src+', Supabase '+dest+'. Copy/verify original data before media.');
  const candidates=await collect();
  console.log('Media candidates detected:',candidates.length,'; mode:',apply?'APPLY':'DRY-RUN','; max batch:',limit);
  let done=0,skipped=0;
  for(const candidate of candidates){
    if(done>=limit)break;
    if(!apply){
      console.log('Candidate:',candidate.table,candidate.id,candidate.field,candidate.index??'');
      done++;continue;
    }
    try{
      const result=await store(candidate.original);
      const state=await replace(candidate,result.url);
      console.log('Verified and '+state+':',candidate.table,candidate.id,candidate.field,result.size+'B');
      done++;
    }catch(error){
      console.error('Stopped safely at',candidate.table,candidate.id,candidate.field,':',error.message);
      throw error;
    }
  }
  console.log('Finished batch; applied:',apply,'; processed:',done,'; source DB unchanged.');
}catch(error){console.error('Media migration aborted:',error.message);process.exitCode=1;
}finally{await Promise.allSettled([source.end(),target.end()]);}
