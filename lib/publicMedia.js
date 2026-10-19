import 'server-only';

const DATA_IMAGE=/^data:image\/(?:jpeg|jpg|png|webp);base64,/i;

export function isEmbeddedImage(value){
  return DATA_IMAGE.test(String(value||''));
}

// Temporary compatibility key for old DB-embedded photos. This samples only
// a bounded number of characters rather than SHA256-hashing megabytes of Base64
// during every server render. New R2 URLs bypass this code completely.
function mediaVersion(value, updatedAt){
  if(updatedAt){
    const time=new Date(updatedAt).getTime();
    if(Number.isFinite(time)&&time>0) return time.toString(36);
  }
  const input=String(value||'');
  let hash=2166136261;
  const probes=48;
  for(let n=0;n<probes;n++){
    const at=Math.floor((input.length-1)*n/(probes-1));
    hash=Math.imul(hash ^ input.charCodeAt(Math.max(0,at)),16777619);
  }
  return `${input.length.toString(36)}-${(hash>>>0).toString(36)}`;
}

export function publicMediaUrl(value,type,id,updatedAt){
  const source=String(value||'').trim();
  if(!isEmbeddedImage(source)) return source;
  return `/api/media/${type}/${encodeURIComponent(String(id))}?v=${mediaVersion(source,updatedAt)}`;
}

export const PRODUCT_CARD_SELECT={
  id:true,
  name:true,
  slug:true,
  basePrice:true,
  compareAt:true,
  image:true,
  updatedAt:true,
  categoryId:true,
  isNew:true,
  category:{select:{id:true,name:true}},
  variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}
};

export function toPublicProductCard(product){
  return {...product,image:publicMediaUrl(product.image,'product',product.id,product.updatedAt)};
}

export function toPublicCategory(category){
  return {...category,image:publicMediaUrl(category.image,'category',category.id)};
}

export function toPublicProductDetail(product){
  if(!product) return product;
  const image=publicMediaUrl(product.image,'product',product.id,product.updatedAt);
  const gallery=(Array.isArray(product.gallery)?product.gallery:[]).map((item,index)=>{
    if(isEmbeddedImage(item)) return publicMediaUrl(item,'gallery',`${product.id}:${index}`,product.updatedAt);
    if(typeof item!=='string'||!item.startsWith('__ATB_DETAIL__')) return item;
    try{
      const payload=JSON.parse(item.slice('__ATB_DETAIL__'.length));
      if(isEmbeddedImage(payload?.image)) payload.image=publicMediaUrl(payload.image,'detail',`${product.id}:${index}`,product.updatedAt);
      return `__ATB_DETAIL__${JSON.stringify(payload)}`;
    }catch{return item}
  });
  const variants=(product.variants||[]).map(variant=>({...variant,image:publicMediaUrl(variant.image,'variant',variant.id,variant.updatedAt)}));
  return {...product,image,gallery,variants};
}
