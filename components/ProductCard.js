import Link from 'next/link';
import { Icon } from './Icons';
import { allAvailableSizesLow, isOnSale, discountPercent } from '../lib/sale';
import StoreImage from './StoreImage';
import WishlistToggle from './WishlistToggle';
export default function ProductCard({product,priority=false}){
  const sale=isOnSale(product), low=allAvailableSizesLow(product.variants);
  const percent=sale?discountPercent(product.basePrice,product.compareAt):null;
  const startingPrice=Number.isFinite(Number(product.basePrice))?Math.round(Number(product.basePrice)):null;
  return <article className="product-card product-card-v5">
    <div className="product-image-wrap product-image-wrap-v5">
      <div className="product-badges">{percent!==null?<span className="sale-badge atabeh-discount-badge-v34" aria-label={`خصم ${percent} بالمئة`}>خصم <bdi dir="ltr">{percent}%</bdi></span>:product.isNew&&<span className="badge">جديد</span>}{low&&<span className="low-stock-badge">أوشك على النفاد</span>}</div>
      <Link prefetch={false} href={`/product/${product.slug}`} className="product-card-image-link"><StoreImage src={product.image} alt={`${product.name} من ${product.category?.name || 'منار العتبة للسجاد'}`} priority={priority} fill sizes="(max-width: 620px) 40vw, (max-width: 1100px) 30vw, 21vw" quality={55}/><span className="quick-view-v5">عرض التفاصيل</span></Link>
      <WishlistToggle product={product} compact/>
    </div>
    <Link prefetch={false} href={`/product/${product.slug}`} className="product-body product-body-v5"><div className="small category-label-v5">{product.category?.name || 'سجاد مختار'}</div><h3>{product.name}</h3><div className="price product-card-price">{sale&&<del>{Number(product.compareAt)} ₪</del>}<span>{startingPrice !== null ? <>من {startingPrice} <small>₪</small></> : 'السعر عند اختيار المقاس'}</span></div><div className="small product-card-note">السعر النهائي حسب المقاس.</div><div className="card-cta card-cta-v5"><span><Icon name="bag" size={17}/> عرض السجادة</span><Icon name="arrow" size={17}/></div></Link>
  </article>;
}
