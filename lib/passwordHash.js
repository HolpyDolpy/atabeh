const encoder=new TextEncoder();

export const PBKDF2_ITERATIONS=600_000;
export const DUMMY_PASSWORD_HASH='pbkdf2$600000$YXRhYmVoLWR1bW15LTAwMQ$mVCTRZSO2X-aVB3yIqhxcg9oXodwuxHgMy2RcIdvep0';

function bytesToBase64Url(bytes){
  let binary='';
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

function base64UrlToBytes(value){
  const normalized=String(value||'').replaceAll('-','+').replaceAll('_','/');
  const padded=normalized+'='.repeat((4-normalized.length%4)%4);
  const binary=atob(padded);
  return Uint8Array.from(binary,char=>char.charCodeAt(0));
}

async function derive(password,salt,iterations){
  const key=await crypto.subtle.importKey('raw',encoder.encode(String(password)),{name:'PBKDF2'},false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256);
  return new Uint8Array(bits);
}

function parsePbkdf2(value){
  const parts=String(value||'').split('$');
  if(parts.length!==4||parts[0]!=='pbkdf2')return null;
  const iterations=Number(parts[1]);
  if(!Number.isSafeInteger(iterations)||iterations<10_000||iterations>5_000_000)return null;
  try{
    const salt=base64UrlToBytes(parts[2]);
    const hash=base64UrlToBytes(parts[3]);
    if(salt.byteLength!==16||hash.byteLength!==32)return null;
    return {iterations,salt,hash};
  }catch{return null}
}

function constantTimeEqual(left,right){
  const length=Math.max(left.byteLength,right.byteLength);
  let difference=left.byteLength^right.byteLength;
  for(let index=0;index<length;index++)difference|=(left[index%left.byteLength]||0)^(right[index%right.byteLength]||0);
  return difference===0;
}

export function isPbkdf2Hash(value){return Boolean(parsePbkdf2(value))}
export function isBcryptHash(value){return /^\$2[aby]\$\d{2}\$/.test(String(value||''))}

export async function hashPassword(password,{iterations=PBKDF2_ITERATIONS,salt}={}){
  const safeSalt=salt instanceof Uint8Array?salt:crypto.getRandomValues(new Uint8Array(16));
  if(safeSalt.byteLength!==16)throw new Error('PBKDF2_SALT_MUST_BE_16_BYTES');
  const hash=await derive(password,safeSalt,iterations);
  return `pbkdf2$${iterations}$${bytesToBase64Url(safeSalt)}$${bytesToBase64Url(hash)}`;
}

export async function verifyPassword(password,storedHash){
  const parsed=parsePbkdf2(storedHash);
  if(parsed){
    const actual=await derive(password,parsed.salt,parsed.iterations);
    const ok=constantTimeEqual(actual,parsed.hash);
    return {ok,format:'pbkdf2',needsRehash:ok&&parsed.iterations<PBKDF2_ITERATIONS};
  }
  if(isBcryptHash(storedHash)){
    const {default:bcrypt}=await import('bcryptjs');
    const ok=await bcrypt.compare(String(password),String(storedHash));
    return {ok,format:'bcrypt',needsRehash:ok};
  }
  // Unknown formats still spend the normal PBKDF2 budget.
  await verifyPassword(password,DUMMY_PASSWORD_HASH);
  return {ok:false,format:'unknown',needsRehash:false};
}
