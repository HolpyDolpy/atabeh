import 'server-only';
import { revalidateTag } from 'next/cache';

export function invalidateCatalog(){
  revalidateTag('catalog');
}

export function invalidateSiteSettings(){
  revalidateTag('site-settings');
}
