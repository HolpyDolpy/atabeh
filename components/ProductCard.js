import Link from 'next/link';
import { Icon } from './Icons';
import { isOnSale, discountPercent } from '../lib/sale';
import StoreImage from './StoreImage';
import WishlistToggle from './WishlistToggle';
import MotionReveal from './MotionReveal';
import AnimatedNumber from './AnimatedNumber';
import BagSizeTrigger from './BagSizeTrigger';
export default function ProductCard({product,priority=false,locale='ar'}){
  const english=locale==='en';
  const productHref=english?`/en/product/${product.slug}`:`/product/${product.slug}`;
  const sale=isOnSale(product);
  const percent=sale?discountPercent(product.basePrice,product.compareAt):null;
  const savings=sale?Number(product.compareAt)-Number(product.basePrice):0;
  const firstVariant=(product.variants||[]).find(variant=>variant?.active!==false);
  const distinguishingDetail=[firstVariant?.color,firstVariant?.pattern]
    .filter(value=>value&&!['افتراضي','النقشة الأصلية'].includes(String(value).trim()))
    .slice(0,2)
    .join(' · ') || (firstVariant?.size ? `مقاس ${firstVariant.size}` : product.category?.name || '');
  const secondaryImage=(product.variants||[]).find(variant=>variant?.image&&variant.image!==product.image)?.image;
  const imageAlt=[product.name,distinguishingDetail,english?'rug':'سجادة'].filter(Boolean).join(' · ');
  return <MotionReveal className="product-card-reveal"><article className={`product-card product-card-v5${sale?' is-sale':''}`}>
    <div className="product-image-wrap product-image-wrap-v5">
      {percent!==null&&<div className="product-badges"><span className="sale-badge atabeh-discount-badge-v34" aria-label={english ? `-${percent}% off` : `خصم ${percent} بالمئة`}><bdi dir="ltr">-{percent}%</bdi></span></div>}
      <Link prefetch={false} href={productHref} className="product-card-image-link">
        <StoreImage src={product.image} alt={imageAlt} priority={priority} fill sizes="(max-width: 620px) 40vw, (max-width: 1100px) 30vw, 21vw" quality={55} className="product-card-image-primary" style={{objectFit:'contain',padding:'10px'}}/>
        {secondaryImage&&<StoreImage src={secondaryImage} alt="" aria-hidden="true" fill sizes="(max-width: 620px) 40vw, (max-width: 1100px) 30vw, 21vw" quality={55} className="product-card-image-secondary" style={{objectFit:'contain',padding:'10px'}}/>}
      </Link>
      <WishlistToggle product={product} compact/>
      <Link prefetch={false} href={`${productHref}#room-preview`} className="product-3d-card-button" aria-label={english ? 'View this rug in your room' : 'شاهد السجادة في الغرفة'} title={english ? 'View this rug in your room' : 'شاهد السجادة في الغرفة'}>
        <span className="product-3d-card-icon-wrap" aria-hidden="true"><svg className="product-3d-card-icon" viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.7 8-4.7M12 12.2V21"/></svg></span>
        <span className="product-3d-card-label">{english ? 'View in room' : 'شاهدها في الغرفة'}</span>
        <bdi className="product-3d-card-badge" dir="ltr">3D</bdi>
      </Link>
    </div>
    <Link prefetch={false} href={productHref} className="product-body product-body-v5"><h3>{product.name}</h3>{distinguishingDetail&&<div className="product-card-detail">{distinguishingDetail}</div>}<div className="price product-card-price">{sale&&<del>{Number(product.compareAt)} {english ? '₪ / m²' : '₪/م²'}</del>}<span>{english ? 'From ' : 'من '}<AnimatedNumber value={Number(product.basePrice)}/> <small>{english ? '₪ / m²' : '₪ / م²'}</small></span></div>{savings>0&&<div className="product-card-savings">{english ? `Save ${savings} ₪ / m²` : `وفّر ${savings} ₪/م²`}</div>}</Link>
    <BagSizeTrigger product={product} locale={locale} className="card-cta card-cta-v5"><span><Icon name="bag" size={17}/> {english ? 'Choose a size' : 'اختر المقاس'}</span><Icon name="arrow" size={17}/></BagSizeTrigger>
  </article></MotionReveal>;
}
