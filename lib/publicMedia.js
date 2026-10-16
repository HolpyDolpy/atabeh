import 'server-only';
import { createHash } from 'crypto';

const DATA_IMAGE=/^data:image\/(?:jpeg|jpg|png|webp);base64,/i;

export function isEmbeddedImage(value){
  return DATA_IMAGE.test(String(value||''));
}

function mediaVersion(value){
  return createHash('sha256').update(String(value||'')).digest('hex').slice(0,12);
}

export function publicMediaUrl(value,type,id){
  const source=String(value||'').trim();
  if(!isEmbeddedImage(source)) return source;
  return `/api/media/${type}/${encodeURIComponent(String(id))}?v=${mediaVersion(source)}`;
}

export const PRODUCT_CARD_SELECT={
  id:true,
  name:true,
  slug:true,
  basePrice:true,
  compareAt:true,
  image:true,
  categoryId:true,
  isNew:true,
  category:{select:{id:true,name:true}},
  variants:{where:{active:true,stock:{gt:0}},select:{stock:true,active:true}}
};

export function toPublicProductCard(product){
  return {...product,image:publicMediaUrl(product.image,'product',product.id)};
}

export function toPublicCategory(category){
  return {...category,image:publicMediaUrl(category.image,'category',category.id)};
}

export function toPublicProductDetail(product){
  if(!product) return product;
  const image=publicMediaUrl(product.image,'product',product.id);
  const gallery=(Array.isArray(product.gallery)?product.gallery:[]).map((item,index)=>{
    if(isEmbeddedImage(item)) return publicMediaUrl(item,'gallery',`${product.id}:${index}`);
    if(typeof item!=='string'||!item.startsWith('__ATB_DETAIL__')) return item;
    try{
      const payload=JSON.parse(item.slice('__ATB_DETAIL__'.length));
      if(isEmbeddedImage(payload?.image)) payload.image=publicMediaUrl(payload.image,'detail',`${product.id}:${index}`);
      return `__ATB_DETAIL__${JSON.stringify(payload)}`;
    }catch{return item}
  });
  const variants=(product.variants||[]).map(variant=>({...variant,image:publicMediaUrl(variant.image,'variant',variant.id)}));
  return {...product,image,gallery,variants};
}
