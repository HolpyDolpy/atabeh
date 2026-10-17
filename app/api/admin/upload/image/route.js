import { handleUpload } from '@vercel/blob/client';
import { requireAdmin } from '../../../../../lib/auth';

export async function POST(request){
  try{
    const body=await request.json();
    const json=await handleUpload({
      body,
      request,
      onBeforeGenerateToken:async()=>{
        if(!await requireAdmin()) throw new Error('غير مصرح. سجّل الدخول كمدير ثم حاول مرة أخرى.');
        return {
          allowedContentTypes:['image/webp','image/jpeg','image/png'],
          maximumSizeInBytes:2*1024*1024,
          addRandomSuffix:true,
          cacheControlMaxAge:60*60*24*365
        };
      },
      onUploadCompleted:async()=>{}
    });
    return Response.json(json);
  }catch(e){
    console.error('Image upload error:',e);
    return Response.json({error:e?.message||'تعذر رفع الصورة.'},{status:400});
  }
}
