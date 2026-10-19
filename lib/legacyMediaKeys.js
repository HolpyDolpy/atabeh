// Shared stable object naming for legacy Atabeh media.
// A bounded fingerprint keeps product pages from hashing multi-MB base64 images.
export function legacyVersion(value,updatedAt){
  if(updatedAt){
    const time=new Date(updatedAt).getTime();
    if(Number.isFinite(time)&&time>0)return time.toString(36);
  }
  const input=String(value||'');
  let hash=2166136261;
  const probes=48;
  for(let n=0;n<probes;n++){
    const at=Math.floor((input.length-1)*n/(probes-1));
    hash=Math.imul(hash^input.charCodeAt(Math.max(0,at)),16777619);
  }
  return `${input.length.toString(36)}-${(hash>>>0).toString(36)}`;
}

export function isLegacyMedia(value){
  const source=String(value||'');
  if(/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(source))return true;
  try{
    const host=new URL(source).hostname.toLowerCase();
    return host==='blob.vercel-storage.com'||host.endsWith('.blob.vercel-storage.com');
  }catch{return false}
}

export function legacyR2Key(type,id,version){
  if(!['product','category','variant','gallery','detail','site','showcase'].includes(String(type)))return null;
  if(!/^[a-zA-Z0-9_-]{1,90}$/.test(String(version||'')))return null;
  const name=Buffer.from(String(id),'utf8').toString('base64url');
  if(!name||name.length>240)return null;
  const folder=type==='site'&&String(id)==='heroVideo'?'homepage':'images';
  return `${folder}/legacy/${type}/${name}/${version}`;
}
