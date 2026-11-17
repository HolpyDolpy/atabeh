export const GALLERY_IMAGE_PREFIX='__ATB_GALLERY__';
const METADATA_PREFIX='__ATB_';

export function parseGalleryImages(gallery=[]){
  const images=[];
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item)continue;
    if(item.startsWith(GALLERY_IMAGE_PREFIX)){
      try{
        const value=JSON.parse(item.slice(GALLERY_IMAGE_PREFIX.length));
        if(value?.src)images.push({src:String(value.src),alt:String(value.alt||'')});
      }catch{}
      continue;
    }
    if(!item.startsWith(METADATA_PREFIX))images.push({src:item,alt:''});
  }
  return images;
}

export function setGalleryImages(gallery=[],images=[]){
  const metadata=(Array.isArray(gallery)?gallery:[]).filter(item=>typeof item==='string'&&item.startsWith(METADATA_PREFIX)&&!item.startsWith(GALLERY_IMAGE_PREFIX));
  const encoded=images.map(image=>`${GALLERY_IMAGE_PREFIX}${JSON.stringify({src:String(image.src||'').trim(),alt:String(image.alt||'').trim()})}`);
  return [...encoded,...metadata];
}
