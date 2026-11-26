import { requireAdmin } from '../../../../../lib/auth';
import { safeMediaBaseName, validateDeclaredUpload } from '../../../../../lib/mediaUploadPolicy';
import { putProductMedia } from '../../../../../lib/r2';
import { sameOriginOrThrow } from '../../../../../lib/security';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return Response.json({error:'طلب غير مسموح.'},{status:403})}
  if(!await requireAdmin()) return Response.json({error:'غير مصرح. سجّل الدخول كمدير ثم حاول مرة أخرى.'},{status:401});

  try{
    const url=new URL(request.url);
    const kind=url.searchParams.get('kind');
    const lengthHeader=request.headers.get('content-length')||request.headers.get('x-upload-size');
    const policy=validateDeclaredUpload(kind,request.headers.get('content-type'),lengthHeader);
    if(!policy.ok)return Response.json({error:policy.error},{status:policy.status});
    const {rule,contentType,extension,declaredSize}=policy;
    if(!request.body) return Response.json({error:'الملف فارغ.'},{status:400});
    // WebP product images are below 2MB. Buffering this *bounded* payload
    // yields an exact-length ArrayBuffer, avoiding Workerd R2 stream errors.
    // Larger videos retain the streaming upload path.
    const body=kind==='image'?await request.arrayBuffer():request.body;
    if(kind==='image'&&(!body.byteLength||body.byteLength>rule.max)){
      return Response.json({error:'حجم الصورة غير صالح.'},{status:413});
    }
    const base=safeMediaBaseName(url.searchParams.get('name'),kind==='image'?'product-image':'hero-video');
    const key=`${rule.folder}/${Date.now()}-${crypto.randomUUID()}-${base}.${extension}`;
    const stored=await putProductMedia(key,body,{
      contentType,
      metadata:{uploadedBy:'atabeh-admin',kind}
    });
    return Response.json({...stored,size:kind==='image'?body.byteLength:declaredSize});
  }catch(error){
    console.error('R2 upload error:',error);
    const setup=String(error?.message||'').includes('R2_PRODUCT_MEDIA_NOT_CONFIGURED');
    return Response.json({error:setup?'تخزين Cloudflare R2 غير مهيأ بعد.':'تعذر رفع الملف. حاول مرة أخرى.'},{status:setup?503:500});
  }
}
