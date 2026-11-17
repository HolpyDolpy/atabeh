import 'server-only';

const DATA_IMAGE=/^data:image\/(?:jpeg|jpg|png|webp);base64,/i;

export function isEmbeddedImage(value){
  return DATA_IMAGE.test(String(value||''));
}

import {isLegacyMedia,legacyVersion} from './legacyMediaKeys';
import {isBlockedPromotionalMedia,CLEAN_RUG_FALLBACK} from './disallowedMedia';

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
    image:safePublicMediaUrl(product.image,'product',product.id,product.updatedAt),
    variants:(product.variants||[]).map(variant=>({
      ...variant,
      price:Number(variant.price),
      image:variant.image&&!isBlockedPromotionalMedia(variant.image)?publicMediaUrl(variant.image,'variant',variant.id,variant.updatedAt):null
    }))
  };
}

export function safePublicMediaUrl(value,type,id,updatedAt,fallback=CLEAN_RUG_FALLBACK){
  return isBlockedPromotionalMedia(value)?fallback:publicMediaUrl(value,type,id,updatedAt);
}

export function toPublicCategory(category){
  return {...category,image:safePublicMediaUrl(category.image,'category',category.id,undefined,'/images/room-living.webp')};
}

export function toPublicProductDetail(product){
  if(!product) return product;
  const image=safePublicMediaUrl(product.image,'product',product.id,product.updatedAt);
  const gallery=(Array.isArray(product.gallery)?product.gallery:[]).filter(item=>!isBlockedPromotionalMedia(item)).map((item,index)=>{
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
  const variants=(product.variants||[]).map(variant=>({...variant,image:variant.image&&!isBlockedPromotionalMedia(variant.image)?publicMediaUrl(variant.image,'variant',variant.id,variant.updatedAt):null}));
  return {...product,image,gallery,variants};
}
