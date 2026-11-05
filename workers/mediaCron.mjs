// Background copy: read the current staging DB, upload verified media to R2.
// Never writes to PostgreSQL and never removes the original images/videos.
// Progress lives in a private R2 object so batches are resumable.
import pg from 'pg';
import { createHash } from 'node:crypto';
import { legacyVersion, legacyR2Key, isLegacyMedia } from '../lib/legacyMediaKeys.js';

const STATE_KEY='system/atabeh-automatic-media-copy-v1.json';
const MAX_ITEMS_PER_RUN=8;
const MAX_STEPS=55;
const MAX_BYTES=100*1024*1024;
const TABLES=['Product','Category','Variant','Gallery','SiteSetting'];
const VIDEO_TYPES=new Set(['video/mp4','video/webm','video/quicktime']);
const IMAGE_TYPES=new Set(['image/jpeg','image/png','image/webp']);

function fresh(){
  return {phase:0,cursor:'',slot:0,completedCycles:0,optimizationCycles:0,copied:0,bytes:0,
    alreadyPresent:0,ignored:0,failed:0,retry:0,lastRun:''};
}
async function loadState(bucket){
  const result=await bucket.get(STATE_KEY);
  if(!result)return fresh();
  try{
    const value=await result.json();
    if(value&&Number.isInteger(value.phase)&&value.phase>=0&&value.phase<TABLES.length)
      return {...fresh(),...value};
  }catch{}
  return fresh();
}
async function saveState(bucket,state){
  state.lastRun=new Date().toISOString();
  await bucket.put(STATE_KEY,JSON.stringify(state),{
    httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}
  });
}
function sourceSlots(phase,row){
  if(phase===0)return [{type:'product',id:row.id,source:row.image,updatedAt:row.updatedAt}];
  if(phase===1)return [{type:'category',id:row.id,source:row.image}];
  if(phase===2)return [{type:'variant',id:row.id,source:row.image,updatedAt:row.updatedAt}];
  if(phase===3)return (row.gallery||[]).map((item,index)=>{
    if(typeof item==='string'&&item.startsWith('__ATB_DETAIL__')){
      try{
        const detail=JSON.parse(item.slice('__ATB_DETAIL__'.length));
        return {type:'detail',id:row.id+':'+index,source:detail?.image,updatedAt:row.updatedAt};
      }catch{return null}
    }
    return {type:'gallery',id:row.id+':'+index,source:item,updatedAt:row.updatedAt};
  });
  const key=row.key;
  if(key==='showcaseCards'){
    try{
      const cards=JSON.parse(row.value);
      return Array.isArray(cards)?cards.map((card,index)=>({
        type:'showcase',id:String(index),source:card?.image
      })):[];
    }catch{return []}
  }
  if(key==='heroPoster'||key==='heroVideo')
    return [{type:'site',id:key,source:row.value}];
  return [];
}
async function nextSlot(db,state){
  const phase=state.phase;
  const sql=phase===0
    ? `SELECT id,image,"updatedAt" FROM public."Product" WHERE id > $1 AND (image LIKE 'data:image/%' OR image LIKE '%blob.vercel-storage.com/%') ORDER BY id LIMIT 1`
    : phase===1
    ? `SELECT id,image FROM public."Category" WHERE id > $1 AND (image LIKE 'data:image/%' OR image LIKE '%blob.vercel-storage.com/%') ORDER BY id LIMIT 1`
    : phase===2
    ? `SELECT id,image,"updatedAt" FROM public."Variant" WHERE id > $1 AND (image LIKE 'data:image/%' OR image LIKE '%blob.vercel-storage.com/%') ORDER BY id LIMIT 1`
    : phase===3
    ? `SELECT id,gallery,"updatedAt" FROM public."Product" WHERE id > $1 AND (gallery::text LIKE '%data:image/%' OR gallery::text LIKE '%blob.vercel-storage.com/%') ORDER BY id LIMIT 1`
    : `SELECT "key",value FROM public."SiteSetting" WHERE "key" > $1 AND (value LIKE '%data:image/%' OR value LIKE '%blob.vercel-storage.com/%') ORDER BY "key" LIMIT 1`;
  const {rows}=await db.query(sql,[state.cursor]);
  if(!rows.length){
    state.phase++;
    state.cursor='';
    state.slot=0;
    state.retry=0;
    if(state.phase===TABLES.length){
      state.phase=0;
      state.completedCycles++;
      return {endOfCycle:true};
    }
    return null;
  }
  const row=rows[0],slots=sourceSlots(phase,row);
  if(state.slot>=slots.length){
    state.cursor=phase===4?row.key:row.id;
    state.slot=0;
    state.retry=0;
    return null;
  }
  const candidate=slots[state.slot];
  return {candidate};
}
async function copyOne(bucket,item){
  const {type,id,source,updatedAt}=item;
  if(!isLegacyMedia(source))return 'ignored';
  const key=legacyR2Key(type,id,legacyVersion(source,updatedAt));
  if(!key)throw Error('Invalid legacy media key');
  const exists=await bucket.head(key);
  if(exists?.size>0)return 'already';

  let responseBody,contentType,expectedSize;
  const sourceText=String(source||'');
  if(sourceText.startsWith('data:image/')){
    const match=sourceText.match(/^data:image\/(jpeg|jpg|png|webp);base64,([\s\S]+)$/i);
    if(!match)throw Error('Invalid embedded image');
    contentType=match[1].toLowerCase()==='jpg'?'image/jpeg':'image/'+match[1].toLowerCase();
    responseBody=Buffer.from(match[2],'base64');
    expectedSize=responseBody.byteLength;
  }else{
    const sourceResponse=await fetch(sourceText,{
      redirect:'follow',signal:AbortSignal.timeout(30000)
    });
    if(!sourceResponse.ok||!sourceResponse.body)
      throw Error('Legacy media download HTTP '+sourceResponse.status);
    contentType=(sourceResponse.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(!IMAGE_TYPES.has(contentType)&&!VIDEO_TYPES.has(contentType))
      throw Error('Unsupported media content type');
    const declared=sourceResponse.headers.get('content-length');
    if(declared&&Number(declared)>MAX_BYTES)throw Error('Media too large');
    responseBody=sourceResponse.body;
    expectedSize=declared?Number(declared):null;
  }
  if(!expectedSize&&expectedSize!==null)throw Error('Empty media');
  if(expectedSize!==null&&(expectedSize<=0||expectedSize>MAX_BYTES))
    throw Error('Media too large or empty');

  // Cloudflare R2 rejects generic TransformStream outputs because their
  // length is unknown. Embedded images are already in a bounded Buffer.
  // Blob files with Content-Length use FixedLengthStream so videos stay
  // streamed and do not consume the Worker's 128MB memory budget.
  const sourceHash=createHash('sha256');
  let written=0;
  const options={
    httpMetadata:{contentType,cacheControl:'public, max-age=31536000, immutable'},
    customMetadata:{source:'legacy-copy-v1'}
  };
  if(Buffer.isBuffer(responseBody)){
    written=responseBody.byteLength;
    if(written>MAX_BYTES)throw Error('Media above safe size limit');
    sourceHash.update(responseBody);
    // Workerd R2 can classify Node Buffer as an arbitrary ReadableStream.
    // Provide a real, exact-length ArrayBuffer instead.
    const bytes=responseBody.buffer.slice(
      responseBody.byteOffset,
      responseBody.byteOffset+responseBody.byteLength
    );
    await bucket.put(key,bytes,options);
  }else if(expectedSize!==null){
    if(typeof FixedLengthStream!=='function')
      throw Error('FixedLengthStream unavailable in this Worker runtime');
    const fixed=new FixedLengthStream(expectedSize);
    const writer=fixed.writable.getWriter();
    const reader=responseBody.getReader();
    const pump=(async()=>{
      try{
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          written+=value.byteLength;
          if(written>expectedSize)throw Error('Source exceeded declared length');
          sourceHash.update(value);
          await writer.write(value);
        }
        if(written!==expectedSize)throw Error('Source shorter than declared length');
        await writer.close();
      }catch(error){
        await writer.abort(error).catch(()=>{});
        throw error;
      }finally{
        reader.releaseLock();
        writer.releaseLock();
      }
    })();
    await Promise.all([bucket.put(key,fixed.readable,options),pump]);
  }else{
    // Unusual Blob origins sometimes omit Content-Length. Safely buffer
    // only small files; retry oversized files later without exhausting RAM.
    const parts=[];
    const reader=responseBody.getReader();
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        written+=value.byteLength;
        if(written>16*1024*1024)
          throw Error('Unknown-length media over 16MB requires a source size');
        parts.push(value);
        sourceHash.update(value);
      }
    }finally{reader.releaseLock()}
    if(!written)throw Error('Empty media');
    const combined=Buffer.concat(parts,written);
    await bucket.put(key,combined.buffer.slice(
      combined.byteOffset,combined.byteOffset+combined.byteLength
    ),options);
  }
  if(written===0||(expectedSize!==null&&expectedSize!==written))
    throw Error('Source length mismatch');
  const stored=await bucket.get(key);
  if(!stored||!('body' in stored)||stored.size!==written)
    throw Error('R2 object size verification failed');
  const checkHash=createHash('sha256');
  const reader=stored.body.getReader();
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      checkHash.update(value);
    }
  }finally{reader.releaseLock()}
  if(checkHash.digest('hex')!==sourceHash.digest('hex'))
    throw Error('R2 SHA256 verification failed');
  return {bytes:written};
}
export async function runAutomaticMediaCopy(env){
  const usingSupabase = env?.ATABEH_DB_PROVIDER === 'supabase'
    && env?.ATABEH_SUPABASE_CUTOVER_APPROVED === '2026-11-02';
  const connectionString = usingSupabase
    ? env?.HYPERDRIVE?.connectionString
    : env?.DATABASE_URL;
  if(!connectionString||!env?.PRODUCT_MEDIA){
    console.error('Media copy requires the active database and PRODUCT_MEDIA binding');
    return;
  }
  const bucket=env.PRODUCT_MEDIA;
  let state=await loadState(bucket);
  // The first two complete, filtered passes cover current legacy media and
  // give transient source failures one retry. New uploads are written to R2.
  if((state.optimizationCycles||0)>=2){
    console.log('Automatic media copy complete; no recurring database scan needed');
    return;
  }
  const db=new pg.Client({
    connectionString,
    connectionTimeoutMillis:9000,
    query_timeout:12000
  });
  try{
    await db.connect();
    let work=0,steps=0;
    while(work<MAX_ITEMS_PER_RUN&&steps++<MAX_STEPS){
      const next=await nextSlot(db,state);
      if(next?.endOfCycle){
        state.optimizationCycles=(state.optimizationCycles||0)+1;
        await saveState(bucket,state);
        break;
      }
      if(!next)continue;
      const item=next.candidate;
      if(!item){state.slot++;continue}
      try{
        const status=await copyOne(bucket,item);
        if(status==='ignored')state.ignored++;
        else if(status==='already')state.alreadyPresent++;
        else if(status&&typeof status.bytes==='number'){
          state.copied++;state.bytes+=status.bytes;
        }
        state.slot++;
        state.retry=0;
        work++;
        await saveState(bucket,state);
      }catch(error){
        state.retry++;
        state.failed++;
        console.error('Media copy item failed:',item.type,
          String(item.source||'').startsWith('data:image/')?'embedded-image':'remote-media',
          error?.message||error);
        if(state.retry>=3){state.retry=0;state.slot++}
        await saveState(bucket,state);
        break; // retry or skip safely at the next scheduled invocation
      }
    }
    await saveState(bucket,state);
    console.log('Media copy batch:',JSON.stringify({
      copied:state.copied,bytes:state.bytes,phase:TABLES[state.phase],
      completedCycles:state.completedCycles,optimizationCycles:state.optimizationCycles,errors:state.failed
    }));
  }catch(error){
    console.error('Automatic media copy postponed:',error?.message||error);
  }finally{
    await db.end().catch(()=>{});
  }
}
