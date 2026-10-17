import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

function normalizeBaseUrl(value){
  return String(value||'').trim().replace(/\/+$/,'');
}

export async function getProductMediaStorage(){
  const {env}=await getCloudflareContext({async:true});
  if(!env?.PRODUCT_MEDIA) throw new Error('R2_PRODUCT_MEDIA_NOT_CONFIGURED');
  return {bucket:env.PRODUCT_MEDIA,publicBaseUrl:normalizeBaseUrl(env.MEDIA_PUBLIC_URL||process.env.MEDIA_PUBLIC_URL)};
}

export function r2PublicUrl(key,publicBaseUrl=''){
  const cleanKey=String(key||'').split('/').map(encodeURIComponent).join('/');
  return publicBaseUrl?`${publicBaseUrl}/${cleanKey}`:`/api/media/r2/${cleanKey}`;
}

export async function putProductMedia(key,body,{contentType,cacheControl='public, max-age=31536000, immutable',metadata}={}){
  const {bucket,publicBaseUrl}=await getProductMediaStorage();
  await bucket.put(key,body,{
    httpMetadata:{contentType,cacheControl},
    customMetadata:metadata
  });
  return {key,url:r2PublicUrl(key,publicBaseUrl)};
}
