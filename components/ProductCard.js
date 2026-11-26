import Link from 'next/link';
import { Icon } from './Icons';
import { allAvailableSizesLow, isOnSale, discountPercent } from '../lib/sale';
import StoreImage from './StoreImage';
import WishlistToggle from './WishlistToggle';
import MotionReveal from './MotionReveal';
import AnimatedNumber from './AnimatedNumber';
import ProductCardTilt from './ProductCardTilt';
import BagSizeTrigger from './BagSizeTrigger';
export default function ProductCard({product,priority=false,locale='ar'}){
  const english=locale==='en';
  const productHref=english?`/en/product/${product.slug}`:`/product/${product.slug}`;
  const sale=isOnSale(product), low=allAvailableSizesLow(product.variants);
  const percent=sale?discountPercent(product.basePrice,product.compareAt):null;
  return <ProductCardTilt><MotionReveal className="product-card-reveal"><article className="product-card product-card-v5">
    <div className="product-image-wrap product-image-wrap-v5">
      <div className="product-badges">{percent!==null?<span className="sale-badge atabeh-discount-badge-v34" aria-label={english ? `${percent}% off` : `خصم ${percent} بالمئة`}>{english ? 'Sale' : 'خصم'} <bdi dir="ltr">{percent}%</bdi></span>:product.isNew&&<span className="badge">{english ? 'New' : 'جديد'}</span>}{low&&<span className="low-stock-badge">{english ? 'Low stock' : 'أوشك على النفاد'}</span>}</div>
      <Link prefetch={false} href={productHref} className="product-card-image-link"><StoreImage src={product.image} alt={`${product.name} ${english ? 'rug' : 'من السجاد'}`} priority={priority} fill sizes="(max-width: 620px) 40vw, (max-width: 1100px) 30vw, 21vw" quality={55}/><span className="quick-view-v5">{english ? 'View details' : 'عرض التفاصيل'}</span></Link>
      <WishlistToggle product={product} compact/>
      <Link prefetch={false} href={`${productHref}#room-preview`} className="product-3d-card-button" aria-label={english ? 'View in 3D' : 'شاهدها بالأبعاد الثلاثية'} title={english ? 'View in 3D' : 'شاهدها بالأبعاد الثلاثية'}><svg className="product-3d-card-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.7 8-4.7M12 12.2V21"/></svg><bdi dir="ltr">3D</bdi></Link>
    </div>
    <Link prefetch={false} href={productHref} className="product-body product-body-v5"><div className="small category-label-v5">{product.category?.name}</div><h3>{product.name}</h3><div className="price product-card-price">{sale&&<del>{Number(product.compareAt)} {english ? '₪ / m²' : '₪/م²'}</del>}<span><AnimatedNumber value={Number(product.basePrice)}/> <small>{english ? '₪ / m²' : '₪ / م²'}</small></span></div><div className="small">{english ? 'Choose a size to see the final price.' : 'اختر المقاس لمعرفة السعر النهائي.'}</div></Link>
    <BagSizeTrigger product={product} locale={locale} className="card-cta card-cta-v5"><span><Icon name="bag" size={17}/> {english ? 'Choose a size' : 'اختر المقاس'}</span><Icon name="arrow" size={17}/></BagSizeTrigger>
  </article></MotionReveal></ProductCardTilt>;
}
