// Minimal browser-only ZIP reader for the fixed Atabeh optimized-image archive.
// Reads the central directory; validates per-file offsets and size before inflate.
// No server-side ZIP decompression (Workers Free CPU and memory limits).
const dec=new TextDecoder('utf-8',{fatal:true});
const MAX_ZIP_BYTES=55*1024*1024;
const MAX_ENTRY_BYTES=3*1024*1024;
const MAX_ENTRIES=140;

export async function openAtabehZip(file){
  if(!file||file.size>MAX_ZIP_BYTES)throw Error('ملف ZIP كبير جداً (55MB الحد الأقصى).');
  const source=await file.arrayBuffer();
  const dv=new DataView(source);
  const u8=new Uint8Array(source);
  let end=-1;
  const low=Math.max(0,u8.length-65557);
  for(let p=u8.length-22;p>=low;p--){
    if(dv.getUint32(p,true)===0x06054b50){end=p;break;}
  }
  if(end<0)throw Error('تعذر قراءة ملف ZIP، تأكد من اختيار الأرشيف الصحيح.');
  const count=dv.getUint16(end+10,true),dirSize=dv.getUint32(end+12,true),dirStart=dv.getUint32(end+16,true);
  if(count>MAX_ENTRIES||dirStart+dirSize>source.byteLength)throw Error('أرشيف غير صالح أو يحتوي ملفات كثيرة.');
  const entries=new Map();
  let p=dirStart;
  for(let n=0;n<count;n++){
    if(p+46>u8.length||dv.getUint32(p,true)!==0x02014b50)throw Error('فهرس ZIP غير صالح.');
    const method=dv.getUint16(p+10,true);
    const compressed=dv.getUint32(p+20,true),size=dv.getUint32(p+24,true);
    const nameLength=dv.getUint16(p+28,true),extraLength=dv.getUint16(p+30,true),commentLength=dv.getUint16(p+32,true);
    const offset=dv.getUint32(p+42,true);
    if(p+46+nameLength+extraLength+commentLength>u8.length)throw Error('اسم ملف غير صالح.');
    const name=dec.decode(u8.subarray(p+46,p+46+nameLength));
    if(!name.startsWith('/')&&!name.includes('../')&&!name.includes('\\')&&!name.endsWith('/')&&size<=MAX_ENTRY_BYTES){
      entries.set(name,{offset,method,compressed,size});
    }
    p+=46+nameLength+extraLength+commentLength;
  }
  async function extract(name){
    const entry=entries.get(name);
    if(!entry)throw Error('ملف الصورة غير موجود في ZIP: '+name);
    if(entry.method!==0&&entry.method!==8)throw Error('نوع ضغط ZIP غير مدعوم.');
    if(entry.offset+30>u8.length||dv.getUint32(entry.offset,true)!==0x04034b50)throw Error('بيانات ملف غير صالحة.');
    const nameLength=dv.getUint16(entry.offset+26,true);
    const extraLength=dv.getUint16(entry.offset+28,true);
    const start=entry.offset+30+nameLength+extraLength;
    if(start+entry.compressed>u8.length)throw Error('الصورة غير مكتملة.');
    const bytes=u8.subarray(start,start+entry.compressed);
    let blob;
    if(entry.method===0){blob=new Blob([bytes]);}
    else{
      if(typeof DecompressionStream!=='function')throw Error('استخدم إصداراً حديثاً من Chrome لفتح ZIP.');
      const decompressed=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      blob=await new Response(decompressed).blob();
    }
    if(blob.size!==entry.size)throw Error('حجم الملف لا يطابق فهرس ZIP.');
    return blob;
  }
  if(!entries.has('atabeh-catalog-review.json'))throw Error('الأرشيف لا يحتوي ملف مراجعة كتالوج عتبة.');
  const manifest=JSON.parse(await (await extract('atabeh-catalog-review.json')).text());
  if(!Array.isArray(manifest.items)||manifest.items.length>100)throw Error('كتالوج غير صالح.');
  for(const item of manifest.items){
    if(!/^atb-draft-[a-z0-9-]+$/.test(String(item.id||'')))throw Error('معرّف منتج غير صالح.');
    if(!String(item.asset||'').startsWith('atabeh-optimized/')||
      !String(item.asset||'').endsWith('.webp')||!entries.has(item.asset))
      throw Error('ملف صورة مفقود: '+item.asset);
    if(item.closeupAsset&&
      (!String(item.closeupAsset).startsWith('atabeh-optimized/')||
       !String(item.closeupAsset).endsWith('.webp')||
       !entries.has(item.closeupAsset)))
      throw Error('صورة التفاصيل مفقودة: '+item.closeupAsset);
    if(item.colorName&&
       (typeof item.colorName!=='string'||item.colorName.length>60||
        !/^#[a-fA-F0-9]{6}$/.test(String(item.colorHex||''))))
      throw Error('لون صورة المنتج غير صالح: '+item.id);
    if(item.sizeOptions&&
       (!Array.isArray(item.sizeOptions)||item.sizeOptions.length>5||
        item.sizeOptions.some(s=>typeof s!=='string'||
          !/^\\d{1,2}(?:\\.\\d{1,2})?x\\d{1,2}(?:\\.\\d{1,2})?$/.test(s))))
      throw Error('خيارات المقاسات غير صالحة: '+item.id);
    if(item.closeupAsset&&(!String(item.closeupAsset).startsWith('atabeh-optimized/')||
      !String(item.closeupAsset).endsWith('.webp')||!entries.has(item.closeupAsset)))
      throw Error('ملف صورة التفاصيل مفقود: '+item.closeupAsset);
  }
  return {items:manifest.items,extract};
}
