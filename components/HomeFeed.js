"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import StoreImage from "./StoreImage";

function money(value) {
  return Math.round(Number(value) || 0);
}

function FeedProductCard({ item }) {
  const { product, sale } = item;
  return (
    <article
      className={`main-hall-card main-hall-product main-hall-card--${item.shape}`}
      data-reveal
    >
      <Link
        prefetch={false}
        href={`/product/${product.slug}`}
        className="main-hall-media"
        aria-label={`عرض ${product.name}`}
      >
        <StoreImage
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 680px) 46vw, (max-width: 1100px) 31vw, 22vw"
          quality={58}
        />
        {product.secondaryImage && (
          <StoreImage
            className="main-hall-secondary-image"
            src={product.secondaryImage}
            alt=""
            fill
            sizes="(max-width: 680px) 46vw, 22vw"
            quality={55}
          />
        )}
        {sale && (
          <span
            className="main-hall-discount"
            aria-label={`خصم ${sale.percent} بالمئة`}
          >
            <bdi dir="ltr">-{sale.percent}%</bdi>
          </span>
        )}
      </Link>
      <Link
        prefetch={false}
        href={`/product/${product.slug}`}
        className="main-hall-product-copy"
      >
        <span>{product.category?.name}</span>
        <h3>{product.name}</h3>
        {(product.subtitle || product.color) && (
          <p className="product-card-subtitle">
            {[product.subtitle, product.color].filter(Boolean).join(" · ")}
          </p>
        )}
        {sale ? (
          <div className="main-hall-sale-price">
            <del>{money(sale.previousPrice)} ₪/م²</del>
            <strong>
              {money(sale.currentPrice)} <small>₪/م²</small>
            </strong>
            <em>وفّر {money(sale.savings)} ₪/م²</em>
            {sale.countdown && (
              <time dateTime={sale.endsAt}>{sale.countdown}</time>
            )}
          </div>
        ) : (
          <strong className="main-hall-regular-price">
            من {money(product.basePrice)} ₪/م²
          </strong>
        )}
      </Link>
    </article>
  );
}

function FeedFeatureCard({ item }) {
  const external = item.href.startsWith("http");
  const content = (
    <>
      <span className="main-hall-feature-media">
        <StoreImage
          src={item.image}
          alt=""
          fill
          sizes="(max-width: 680px) 46vw, 45vw"
          quality={62}
        />
      </span>
      <span className="main-hall-feature-copy">
        <small>
          {item.type === "category"
            ? "تصفّح حسب النوع"
            : item.type === "size"
              ? "تصفّح حسب المقاس"
              : item.type === "room"
                ? "تصفّح حسب الغرفة"
                : "تفصيل حسب الطلب"}
        </small>
        <strong>{item.title}</strong>
        <b>
          {item.type === "custom" ? "اسأل على واتساب ↗" : "شاهد الخيارات ←"}
        </b>
      </span>
    </>
  );
  const className = `main-hall-card main-hall-feature main-hall-feature--${item.type} main-hall-card--${item.shape}`;
  return external ? (
    <a
      className={className}
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      data-reveal
    >
      {content}
    </a>
  ) : (
    <Link prefetch={false} className={className} href={item.href} data-reveal>
      {content}
    </Link>
  );
}

function FeedReviewCard({ item }) {
  const review = item.review;
  return (
    <article
      className={`main-hall-card main-hall-review main-hall-card--${item.shape}`}
      data-reveal
    >
      <span aria-label={`${review.rating} من 5`}>
        {"★".repeat(review.rating)}
        {"☆".repeat(5 - review.rating)}
      </span>
      <blockquote>“{review.text}”</blockquote>
      <strong>{review.name}</strong>
      <small>{review.city}</small>
      {review.photos?.[0] && (
        <span className="main-hall-review-photo">
          <StoreImage
            src={review.photos[0]}
            alt={`صورة من تقييم ${review.name}`}
            fill
            sizes="(max-width: 680px) 46vw, 22vw"
            quality={55}
          />
        </span>
      )}
    </article>
  );
}

function FeedCard({ item }) {
  return item.type === "product" ? (
    <FeedProductCard item={item} />
  ) : item.type === "review" ? (
    <FeedReviewCard item={item} />
  ) : (
    <FeedFeatureCard item={item} />
  );
}

export default function HomeFeed({ initialItems, total, children }) {
  const [items, setItems] = useState(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root
        .querySelectorAll("[data-reveal]")
        .forEach((card) => card.classList.add("is-revealed"));
      return undefined;
    }
    root.classList.add("feed-reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.08 },
    );
    root
      .querySelectorAll("[data-reveal]:not(.is-revealed)")
      .forEach((card, index) => {
        card.style.setProperty(
          "--reveal-delay",
          `${Math.min(index % 6, 5) * 35}ms`,
        );
        observer.observe(card);
      });
    return () => observer.disconnect();
  }, [items.length]);

  async function loadMore() {
    if (loading || items.length >= total) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/home-feed?offset=${items.length}&limit=12`,
        { headers: { accept: "application/json" } },
      );
      if (!response.ok) throw new Error("feed");
      const payload = await response.json();
      setItems((current) => [...current, ...(payload.items || [])]);
    } catch {
      setError("تعذّر تحميل المزيد الآن. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  const first = items.slice(0, 12),
    rest = items.slice(12);
  return (
    <div ref={rootRef} className="main-hall-feed">
      <div className="main-hall-grid">
        {first.map((item) => (
          <FeedCard key={item.id} item={item} />
        ))}
      </div>
      {children}
      {rest.length > 0 && (
        <div className="main-hall-grid main-hall-grid--continued">
          {rest.map((item) => (
            <FeedCard key={item.id} item={item} />
          ))}
        </div>
      )}
      {items.length < total && (
        <div className="main-hall-more">
          <button
            type="button"
            className="btn btn-outline"
            onClick={loadMore}
            disabled={loading}
          >
            {loading ? "جاري التحميل…" : "اكتشف المزيد"}
          </button>
          {error && <p role="status">{error}</p>}
        </div>
      )}
    </div>
  );
}
