import Link from "next/link";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { prisma } from "../../../lib/db";
import ProductConfigurator from "../../../components/ProductConfigurator";
import ProductCard from "../../../components/ProductCard";
import {
  parseCustomSizeConfig,
  parseProductOptions,
} from "../../../lib/variantDetails";
import {
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  cleanDescription,
  jsonLd,
} from "../../../lib/seo";
import {
  PRODUCT_CARD_SELECT,
  toPublicProductCard,
  toPublicProductDetail,
} from "../../../lib/publicMedia";
import {
  getPreviewProduct,
  getPreviewRelatedProducts,
} from "../../../lib/catalogCache";
import { beginRouteTiming } from "../../../lib/routeTiming";
import { getApprovedProductReviews } from "../../../lib/reviewCache";

export const revalidate = 300;

const productQuery = unstable_cache(
  async (slug) => {
    try {
      const product = await prisma.product.findUnique({
        where: { slug },
        select: {
          id: true,
          name: true,
          subtitle: true,
          color: true,
          slug: true,
          description: true,
          categoryId: true,
          basePrice: true,
          compareAt: true,
          image: true,
          gallery: true,
          active: true,
          updatedAt: true,
          category: { select: { name: true } },
          variants: {
            where: { active: true, stock: { gt: 0 } },
            select: {
              id: true,
              sku: true,
              size: true,
              color: true,
              colorHex: true,
              pattern: true,
              image: true,
              price: true,
              stock: true,
              active: true,
              updatedAt: true,
            },
            orderBy: [
              { color: "asc" },
              { pattern: "asc" },
              { price: "asc" },
              { size: "asc" },
            ],
          },
        },
      });
      return toPublicProductDetail(product);
    } catch (error) {
      console.error(
        "Product detail unavailable:",
        error?.code || error?.message || error,
      );
      return toPublicProductDetail(getPreviewProduct(slug));
    }
  },
  ["product-by-slug-v3"],
  { revalidate: 300, tags: ["catalog"] },
);
const getProduct = cache(productQuery);

const relatedQuery = unstable_cache(
  async (productId, categoryId) => {
    try {
      const sameCategory = await prisma.product.findMany({
        where: { active: true, categoryId, id: { not: productId } },
        select: PRODUCT_CARD_SELECT,
        orderBy: [
          { featured: "desc" },
          { bestseller: "desc" },
          { createdAt: "desc" },
        ],
        take: 6,
      });
      if (sameCategory.length >= 6)
        return sameCategory.map(toPublicProductCard);
      const existingIds = [productId, ...sameCategory.map((item) => item.id)];
      const fallback = await prisma.product.findMany({
        where: { active: true, id: { notIn: existingIds } },
        select: PRODUCT_CARD_SELECT,
        orderBy: [
          { featured: "desc" },
          { bestseller: "desc" },
          { createdAt: "desc" },
        ],
        take: 6 - sameCategory.length,
      });
      return [...sameCategory, ...fallback].map(toPublicProductCard);
    } catch (error) {
      console.error(
        "Related products unavailable:",
        error?.code || error?.message || error,
      );
      return getPreviewRelatedProducts(productId, categoryId);
    }
  },
  ["related-products-v3"],
  { revalidate: 300, tags: ["catalog"] },
);
const getRelatedProducts = cache(relatedQuery);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product || !product.active)
    return {
      title: "المنتج غير موجود",
      robots: { index: false, follow: false },
    };
  const description = cleanDescription(
    product.description,
    `${product.name} من ${SITE_NAME}. اختر اللون والنقشة والمقاس وشاهد السعر قبل الطلب.`,
  );
  const image = product.image || "/images/room-rug-preview.webp";
  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      url: `/product/${product.slug}`,
      title: product.name,
      description,
      images: image ? [{ url: image, alt: product.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({ params }) {
  const endTiming = beginRouteTiming("/product/[slug]");
  try {
    const { slug } = await params;
    const product = await getProduct(slug);
    if (!product || !product.active) notFound();

    const [related,reviews] = await Promise.all([getRelatedProducts(product.id, product.categoryId),getApprovedProductReviews(product.id)]);

    const customSize = parseCustomSizeConfig(product.gallery),
      productOptions = parseProductOptions(product.gallery);
    const safe = JSON.parse(
      JSON.stringify({
        ...product,
        customSizeEnabled: customSize.enabled,
        customSizeMinWidth: customSize.minWidth,
        customSizeMaxWidth: customSize.maxWidth,
        customSizeMinLength: customSize.minLength,
        customSizeMaxLength: customSize.maxLength,
        customSizeWidthMode: customSize.widthMode,
        customSizeLengthMode: customSize.lengthMode,
        customSizeFixedWidth: customSize.fixedWidth,
        customSizeFixedLength: customSize.fixedLength,
        productOptions,
      }),
    );
    const safeRelated = JSON.parse(JSON.stringify(related));
    const productImage = absoluteUrl(product.image || "/images/room-rug-preview.webp");
    const productUrl = absoluteUrl(`/product/${product.slug}`);
    const productSchema = {
      "@context": "https://schema.org",
      "@type": "Product",
      "@id": `${productUrl}#product`,
      name: product.name,
      description: cleanDescription(product.description),
      image: [productImage],
      url: productUrl,
      category: product.category?.name,
      sku: product.variants[0]?.sku,
      offers: {
        "@type": "AggregateOffer",
        seller: { "@id": `${SITE_URL}/#organization` },
        url: productUrl,
        priceCurrency: "ILS",
        lowPrice: String(
          Math.min(
            Number(product.basePrice),
            ...product.variants.map((variant) => Number(variant.price)),
          ),
        ),
        highPrice: String(
          Math.max(
            Number(product.basePrice),
            ...product.variants.map((variant) => Number(variant.price)),
          ),
        ),
        offerCount: product.variants.length || 1,
        availability: product.variants.length
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      },
      ...(reviews.length?{
        aggregateRating:{'@type':'AggregateRating',ratingValue:String(reviews.reduce((sum,review)=>sum+review.rating,0)/reviews.length),reviewCount:reviews.length},
        review:reviews.map(review=>({'@type':'Review',author:{'@type':'Person',name:review.name},reviewBody:review.text,reviewRating:{'@type':'Rating',ratingValue:review.rating,bestRating:5}}))
      }:{}),
    };
    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "الرئيسية",
          item: absoluteUrl("/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "كل السجاد",
          item: absoluteUrl("/shop"),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: product.name,
          item: productUrl,
        },
      ],
    };

    return (
      <main id="main-content">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
        />
        <section className="section product-detail-section">
          <div className="container">
            <ProductConfigurator product={safe} />
          </div>
        </section>

        {reviews.length>0&&<section className="section product-reviews" aria-labelledby="product-reviews-title"><div className="container"><div className="section-head"><div><span className="eyebrow">آراء حقيقية</span><h2 id="product-reviews-title">تجارب الزبائن</h2></div></div><div className="review-cards">{reviews.map(review=><article key={review.id} className="review-card"><span aria-label={`${review.rating} من 5`}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</span><blockquote>“{review.text}”</blockquote><strong>{review.name}</strong><small>{review.city}</small>{review.photos?.length>0&&<div className="review-photos">{review.photos.map((photo,index)=><img key={photo} src={photo} alt={`صورة من تقييم ${review.name} ${index+1}`} loading="lazy" decoding="async"/>)}</div>}</article>)}</div></div></section>}

        <section
          className="section related-products-section"
          aria-labelledby="related-products-title"
        >
          <div className="container">
            <div className="section-head related-products-head">
              <div>
                <span className="eyebrow">استمر بالتصفح</span>
                <h2 id="related-products-title">قد يعجبك أيضاً</h2>
                <p className="related-products-copy">
                  خيارات قريبة من هذا السجاد حتى تقدر تكمل المقارنة بدون ما ترجع
                  للبداية.
                </p>
              </div>
              <Link className="btn btn-outline" href="/shop">
                عرض كل السجاد
              </Link>
            </div>
            {safeRelated.length > 0 ? (
              <div className="grid products products-v5 related-products-grid">
                {safeRelated.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            ) : (
              <div className="related-products-empty">
                <p>شاهد باقي تشكيلتنا واختر السجاد المناسب لك.</p>
                <Link className="btn btn-primary" href="/shop">
                  متابعة التسوق
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>
    );
  } finally {
    endTiming();
  }
}
