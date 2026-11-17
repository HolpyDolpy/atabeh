import Link from "next/link";
import { Suspense } from "react";
import HeroMedia from "../components/HeroMedia";
import HomeHeroContent from "../components/HomeHeroContent";
import HomeHeroHeader from "../components/HomeHeroHeader";
import HomeFeed from "../components/HomeFeed";
import PageSkeleton from "../components/PageSkeleton";
import ProductCard from "../components/ProductCard";
import { getHomepageCatalog } from "../lib/catalogCache";
import { buildHomeFeed } from "../lib/homeFeed";
import { getSaleSummary, sortByHighestDiscount } from "../lib/sale";
import {
  getPublicHomeSettings,
  parseFeaturedProductIds,
} from "../lib/siteSettings";
import { beginRouteTiming } from "../lib/routeTiming";
import { getApprovedHomeReviews } from "../lib/reviewCache";

export const metadata = { alternates: { canonical: "/" } };
export const revalidate = 300;

function optimizedHeroPoster(source) {
  const value = String(source || "");
  if (!value.startsWith("/api/media/")) return value;
  return `/cdn-cgi/image/width=1600,quality=75,format=auto,fit=scale-down${value}`;
}

function SaleBand({ products, saleEndDate }) {
  const active = sortByHighestDiscount(products, saleEndDate)
    .map((product) => ({
      product,
      sale: getSaleSummary(product, { endDate: saleEndDate }),
    }))
    .filter((item) => item.sale);
  if (!active.length) return null;
  const maxDiscount = active[0].sale.percent;
  const countdown = active.find((item) => item.sale.countdown)?.sale.countdown;
  return (
    <section className="home-sale-band" aria-labelledby="home-sale-title">
      <div className="container">
        <div className="home-sale-heading">
          <div>
            <span>عروض لا تفوّت</span>
            <h2 id="home-sale-title">
              حتى <bdi dir="ltr">-{maxDiscount}%</bdi> خصم
            </h2>
            {countdown && <time>{countdown}</time>}
          </div>
          <Link href="/sale">شاهد كل العروض ←</Link>
        </div>
        <div className="home-sale-rail" aria-label="منتجات عليها خصم">
          {active.slice(0, 8).map(({ product }) => (
            <div key={product.id}>
              <ProductCard product={product} saleEndDate={saleEndDate} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductRail({ title, href, products, saleEndDate }) {
  if (!products?.length) return null;
  const headingId = `rail-${title.replace(/\s+/g, "-")}`;
  return (
    <section className="main-hall-rail" aria-labelledby={headingId}>
      <div className="main-hall-rail-head">
        <h3 id={headingId}>{title}</h3>
        <Link href={href}>عرض الكل ←</Link>
      </div>
      <div className="main-hall-rail-track">
        {products.slice(0, 10).map((product) => (
          <div key={product.id}>
            <ProductCard product={product} saleEndDate={saleEndDate} />
          </div>
        ))}
      </div>
    </section>
  );
}

function TypeRails({ products, saleEndDate }) {
  const groups = new Map();
  for (const product of products) {
    const slug = product.category?.slug;
    if (!slug) continue;
    if (!groups.has(slug))
      groups.set(slug, { name: product.category.name, products: [] });
    groups.get(slug).products.push(product);
  }
  return [...groups.entries()]
    .filter(([, group]) => group.products.length >= 3)
    .slice(0, 2)
    .map(([slug, group]) => (
      <ProductRail
        key={slug}
        title={group.name}
        href={`/shop?category=${encodeURIComponent(slug)}`}
        products={group.products}
        saleEndDate={saleEndDate}
      />
    ));
}

async function CatalogStream({
  featuredIds,
  hasExplicitFeaturedSelection,
  roomPhoto,
}) {
  const endTiming = beginRouteTiming("/home/catalog");
  const [catalog, reviews] = await Promise.all([
    getHomepageCatalog(featuredIds, hasExplicitFeaturedSelection),
    getApprovedHomeReviews(),
  ]).finally(endTiming);
  const saleEndDate =
    process.env.SALE_ENDS_AT || process.env.NEXT_PUBLIC_SALE_ENDS_AT || null;
  const feed = buildHomeFeed({
    products: catalog.products,
    categories: catalog.categories,
    reviews,
    roomPhoto,
    saleEndDate,
  });
  return (
    <>
      <SaleBand products={catalog.saleCandidates} saleEndDate={saleEndDate} />
      <section className="main-hall" aria-labelledby="main-hall-title">
        <div className="container">
          <header className="main-hall-heading">
            <span>الصالة الرئيسية</span>
            <h2 id="main-hall-title">اختيارات كثيرة، في مسار واحد</h2>
            <p>سجاد، أنواع، غرف ومقاسات من المنتجات المتوفرة.</p>
          </header>
          <HomeFeed initialItems={feed.slice(0, 24)} total={feed.length}>
            <div className="main-hall-rails">
              <ProductRail
                title="وصل حديثاً"
                href="/shop?filter=new"
                products={catalog.newItems}
                saleEndDate={saleEndDate}
              />
              <ProductRail
                title="الأكثر مبيعاً"
                href="/shop?filter=best"
                products={catalog.bestSellers}
                saleEndDate={saleEndDate}
              />
              <TypeRails
                products={catalog.products}
                saleEndDate={saleEndDate}
              />
            </div>
          </HomeFeed>
        </div>
      </section>
    </>
  );
}

export default async function Home() {
  const endTiming = beginRouteTiming("/home");
  try {
    const home = await getPublicHomeSettings();
    const featuredIds = parseFeaturedProductIds(home.featuredProductIds);
    const hasExplicitFeaturedSelection =
      String(home.featuredProductIds || "").trim().length > 0;
    const legacyBundledHero =
      home.heroPoster === "/videos/hero-a.webp" ||
      home.heroPoster === "/videos/hero-a.jpg";
    const heroPoster = optimizedHeroPoster(
      legacyBundledHero ? "/images/room-living.webp" : home.heroPoster,
    );
    const heroVideo =
      legacyBundledHero &&
      (home.heroVideo === "/videos/hero-loop.mp4" || !home.heroVideo)
        ? ""
        : home.heroVideo;
    return (
      <main id="main-content" className="clean-home">
        {heroPoster && (
          <link
            rel="preload"
            as="image"
            href={heroPoster}
            fetchPriority="high"
          />
        )}
        <HomeHeroHeader />
        <section
          className="hero-full-v27 clean-home-hero"
          aria-label="منار العتبة للسجاد والموكيت"
          style={{ backgroundImage: `url("${heroPoster}")` }}
        >
          <HeroMedia video={heroVideo} poster={heroPoster} />
          <HomeHeroContent />
        </section>
        <Suspense
          fallback={
            <section className="section">
              <PageSkeleton compact />
            </section>
          }
        >
          <CatalogStream
            featuredIds={featuredIds}
            hasExplicitFeaturedSelection={hasExplicitFeaturedSelection}
            roomPhoto={home.roomPhoto}
          />
        </Suspense>
      </main>
    );
  } finally {
    endTiming();
  }
}
