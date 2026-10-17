import { requireAdmin } from '../../../../../lib/auth';
import { putProductMedia } from '../../../../../lib/r2';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const TYPES={
  image:{
    max:2*1024*1024,
    folder:'images',
    allowed:new Set(['image/webp','image/jpeg','image/png'])
  },
  video:{
    max:40*1024*1024,
    folder:'homepage',
    allowed:new Set(['video/mp4','video/webm','video/quicktime'])
  }
};

const EXTENSIONS={
  'image/webp':'webp','image/jpeg':'jpg','image/png':'png',
  'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'
};

function safeBaseName(value,fallback){
  return String(value||fallback)
    .replace(/\.[^.]+$/,'')
    .replace(/[^a-zA-Z0-9_-]+/g,'-')
    .replace(/^-+|-+$/g,'')
    .slice(0,80)||fallback;
}

export async function POST(request){
  if(!await requireAdmin()) return Response.json({error:'غير مصرح. سجّل الدخول كمدير ثم حاول مرة أخرى.'},{status:401});

  try{
    const url=new URL(request.url);
    const kind=url.searchParams.get('kind');
    const rule=TYPES[kind];
    if(!rule) return Response.json({error:'نوع الملف غير مدعوم.'},{status:400});

    const contentType=String(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(!rule.allowed.has(contentType)) return Response.json({error:'صيغة الملف غير مدعومة.'},{status:415});

    const declaredSize=Number(request.headers.get('content-length')||0);
    if(declaredSize>rule.max) return Response.json({error:'حجم الملف أكبر من الحد المسموح.'},{status:413});

    const body=await request.arrayBuffer();
    if(!body.byteLength) return Response.json({error:'الملف فارغ.'},{status:400});
    if(body.byteLength>rule.max) return Response.json({error:'حجم الملف أكبر من الحد المسموح.'},{status:413});

    const extension=EXTENSIONS[contentType];
    const base=safeBaseName(url.searchParams.get('name'),kind==='image'?'product-image':'hero-video');
    const key=`${rule.folder}/${Date.now()}-${crypto.randomUUID()}-${base}.${extension}`;
    const stored=await putProductMedia(key,body,{
      contentType,
      metadata:{uploadedBy:'atabeh-admin',kind}
    });
    return Response.json({...stored,size:body.byteLength});
  }catch(error){
    console.error('R2 upload error:',error);
    const setup=String(error?.message||'').includes('R2_PRODUCT_MEDIA_NOT_CONFIGURED');
    return Response.json({error:setup?'تخزين Cloudflare R2 غير مهيأ بعد.':'تعذر رفع الملف. حاول مرة أخرى.'},{status:setup?503:500});
  }
}
