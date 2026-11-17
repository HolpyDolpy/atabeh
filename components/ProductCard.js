import Link from "next/link";
import { Icon } from "./Icons";
import {
  allAvailableSizesLow,
  getSaleSummary,
  productCurrentPrice,
} from "../lib/sale";
import StoreImage from "./StoreImage";
import WishlistToggle from "./WishlistToggle";
export default function ProductCard({
  product,
  priority = false,
  saleEndDate = null,
  topDeal = false,
}) {
  const sale = getSaleSummary(product, { endDate: saleEndDate }),
    low = allAvailableSizesLow(product.variants);
  const startingPrice = productCurrentPrice(product);
  const secondaryImage =
    product.secondaryImage ||
    (product.variants || [])
      .map((variant) => variant.image)
      .find((image) => image && image !== product.image);
  return (
    <article className="product-card product-card-v5">
      <div className="product-image-wrap product-image-wrap-v5">
        <div className="product-badges">
          {sale ? (
            <span
              className="sale-badge atabeh-discount-badge-v34"
              aria-label={`خصم ${sale.percent} بالمئة`}
            >
              <bdi dir="ltr">-{sale.percent}%</bdi>
            </span>
          ) : (
            product.isNew && <span className="badge">جديد</span>
          )}
          {low && <span className="low-stock-badge">أوشك على النفاد</span>}
        </div>
        {topDeal && <span className="top-deal-ribbon">الأكثر توفيراً</span>}
        <Link
          prefetch={false}
          href={`/product/${product.slug}`}
          className="product-card-image-link"
          {...(sale?{'data-analytics-event':'sale_card_click','data-analytics-label':product.slug}:{})}
        >
          <StoreImage
            src={product.image}
            alt={`${product.name} من ${product.category?.name || "منار العتبة للسجاد"}`}
            priority={priority}
            fill
            sizes="(max-width: 620px) 40vw, (max-width: 1100px) 30vw, 21vw"
            quality={55}
          />
          {secondaryImage && (
            <StoreImage
              className="product-card-secondary-image"
              src={secondaryImage}
              alt=""
              fill
              sizes="(max-width: 620px) 40vw, 21vw"
              quality={52}
            />
          )}
          <span className="quick-view-v5">عرض التفاصيل</span>
        </Link>
        <WishlistToggle product={product} compact />
      </div>
      <Link
        prefetch={false}
        href={`/product/${product.slug}`}
        className="product-body product-body-v5"
      >
        <div className="small category-label-v5">
          {product.category?.name || "سجاد مختار"}
        </div>
      <h3>{product.name}</h3>
      {(product.subtitle||product.color)&&<p className="product-card-subtitle">{[product.subtitle,product.color].filter(Boolean).join(' · ')}</p>}
        {sale ? (
          <div className="product-card-sale">
            <del>{Math.round(sale.previousPrice)} ₪/م²</del>
            <strong>
              {Math.round(sale.currentPrice)} <small>₪/م²</small>
            </strong>
            <span>وفّر {Math.round(sale.savings)} ₪/م²</span>
            {sale.countdown && (
              <time dateTime={sale.endsAt}>{sale.countdown}</time>
            )}
          </div>
        ) : (
          <div className="price product-card-price">
            <span>
              {startingPrice !== null ? (
                <>
                  من {Math.round(startingPrice)} <small>₪/م²</small>
                </>
              ) : (
                "السعر عند اختيار المقاس"
              )}
            </span>
          </div>
        )}
        <div className="small product-card-note">السعر النهائي حسب المقاس.</div>
        <div className="card-cta card-cta-v5">
          <span>
            <Icon name="bag" size={17} /> عرض السجادة
          </span>
          <Icon name="arrow" size={17} />
        </div>
      </Link>
    </article>
  );
}
