export function uploadMedia(file,kind,onProgress){
  return new Promise((resolve,reject)=>{
    const query=new URLSearchParams({kind,name:file.name||`${kind}-upload`});
    const request=new XMLHttpRequest();
    request.open('POST',`/api/admin/upload/r2?${query}`);
    request.responseType='json';
    request.setRequestHeader('Content-Type',file.type||'application/octet-stream');
    // Some mobile/proxy paths strip Content-Length. Preserve the bounded File
    // size in a same-origin header so the Worker can still validate the upload.
    request.setRequestHeader('X-Upload-Size',String(file.size));
    request.upload.onprogress=event=>{
      if(event.lengthComputable) onProgress?.(Math.round((event.loaded/event.total)*100));
    };
    request.onload=()=>{
      const payload=request.response||{};
      if(request.status>=200&&request.status<300&&payload.url) resolve(payload);
      else reject(new Error(payload.error||`Upload failed (${request.status})`));
    };
    request.onerror=()=>reject(new Error('تعذر الاتصال بخدمة رفع الملفات.'));
    request.onabort=()=>reject(new Error('تم إلغاء رفع الملف.'));
    request.send(file);
  });
}
