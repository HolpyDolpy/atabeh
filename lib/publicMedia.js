import 'server-only';

const DATA_IMAGE=/^data:image\/(?:jpeg|jpg|png|webp);base64,/i;

export function isEmbeddedImage(value){
  return DATA_IMAGE.test(String(value||''));
}

import {isLegacyMedia,legacyVersion} from './legacyMediaKeys';

export function publicMediaUrl(value,type,id,updatedAt){
  const source=String(value||'').trim();
  if(!isLegacyMedia(source))return source;
  return `/api/media/${type}/${encodeURIComponent(String(id))}?v=${legacyVersion(source,updatedAt)}`;
}

export const PRODUCT_CARD_SELECT={
  id:true,
  name:true,
  subtitle:true,
  color:true,
  slug:true,
  basePrice:true,
  compareAt:true,
  image:true,
  updatedAt:true,
  categoryId:true,
  featured:true,
  bestseller:true,
  isNew:true,
  category:{select:{id:true,name:true,slug:true}},
  variants:{
    where:{active:true,stock:{gt:0}},
    select:{id:true,size:true,price:true,stock:true,active:true,image:true,updatedAt:true}
  }
};

export function toPublicProductCard(product){
  return {
    ...product,
    basePrice:Number(product.basePrice),
    compareAt:product.compareAt==null?null:Number(product.compareAt),
    image:publicMediaUrl(product.image,'product',product.id,product.updatedAt),
    variants:(product.variants||[]).map(variant=>({
      ...variant,
      price:Number(variant.price),
      image:variant.image?publicMediaUrl(variant.image,'variant',variant.id,variant.updatedAt):null
    }))
  };
}

export function toPublicCategory(category){
  return {...category,image:publicMediaUrl(category.image,'category',category.id)};
}

export function toPublicProductDetail(product){
  if(!product) return product;
  const image=publicMediaUrl(product.image,'product',product.id,product.updatedAt);
  const gallery=(Array.isArray(product.gallery)?product.gallery:[]).map((item,index)=>{
    if(isEmbeddedImage(item)) return publicMediaUrl(item,'gallery',`${product.id}:${index}`,product.updatedAt);
    if(typeof item==='string'&&item.startsWith('__ATB_GALLERY__')){
      try{
        const payload=JSON.parse(item.slice('__ATB_GALLERY__'.length));
        if(isEmbeddedImage(payload?.src)) payload.src=publicMediaUrl(payload.src,'gallery',`${product.id}:${index}`,product.updatedAt);
        return `__ATB_GALLERY__${JSON.stringify(payload)}`;
      }catch{return item}
    }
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
