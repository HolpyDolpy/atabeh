import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';

export function invalidateCatalog(productSlug){
  revalidateTag('catalog');
  revalidatePath('/');
  revalidatePath('/shop');
  revalidatePath('/sale');
  revalidatePath('/sitemap.xml');
  if(productSlug)revalidatePath(`/product/${productSlug}`);
}

export function invalidateSiteSettings(){
  revalidateTag('site-settings');
}
