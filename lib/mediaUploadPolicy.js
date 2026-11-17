export const MEDIA_UPLOAD_RULES={
  image:{max:2*1024*1024,folder:'images',allowed:new Set(['image/webp','image/jpeg','image/png'])},
  video:{max:40*1024*1024,folder:'homepage',allowed:new Set(['video/mp4','video/webm','video/quicktime'])}
};

const EXTENSIONS={
  'image/webp':'webp',
  'image/jpeg':'jpg',
  'image/png':'png',
  'video/mp4':'mp4',
  'video/webm':'webm',
  'video/quicktime':'mov'
};

export function safeMediaBaseName(value,fallback){
  return String(value||fallback)
    .replace(/\.[^.]+$/,'')
    .replace(/[^a-zA-Z0-9_-]+/g,'-')
    .replace(/^-+|-+$/g,'')
    .slice(0,80)||fallback;
}

export function validateDeclaredUpload(kind,contentType,lengthHeader){
  const rule=MEDIA_UPLOAD_RULES[kind];
  if(!rule)return {ok:false,status:400,error:'نوع الملف غير مدعوم.'};
  const normalizedType=String(contentType||'').split(';')[0].trim().toLowerCase();
  if(!rule.allowed.has(normalizedType))return {ok:false,status:415,error:'صيغة الملف غير مدعومة.'};
  if(kind==='video'&&!lengthHeader)return {ok:false,status:411,error:'تعذر تحديد حجم الفيديو. حاول إعادة الرفع.'};
  const declaredSize=Number(lengthHeader);
  if(lengthHeader&&(!Number.isSafeInteger(declaredSize)||declaredSize<=0||declaredSize>rule.max)){
    return {ok:false,status:413,error:'حجم الملف أكبر من الحد المسموح.'};
  }
  return {ok:true,rule,contentType:normalizedType,extension:EXTENSIONS[normalizedType],declaredSize:lengthHeader?declaredSize:0};
}
