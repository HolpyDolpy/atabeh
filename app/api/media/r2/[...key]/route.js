import { getProductMediaStorage } from '../../../../../lib/r2';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(_request,{params}){
  try{
    const {key}=await params;
    const objectKey=(Array.isArray(key)?key:[key]).filter(Boolean).join('/');
    if(!objectKey) return new Response('Not found',{status:404});
    const {bucket}=await getProductMediaStorage();
    const object=await bucket.get(objectKey);
    if(!object) return new Response('Not found',{status:404});
    const headers=new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag',object.httpEtag);
    headers.set('cache-control',headers.get('cache-control')||'public, max-age=31536000, immutable');
    headers.set('x-content-type-options','nosniff');
    return new Response(object.body,{headers});
  }catch(error){
    console.error('R2 media read error:',error);
    return new Response('Storage unavailable',{status:503});
  }
}
