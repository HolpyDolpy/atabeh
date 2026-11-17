import { getSaleSummary } from "./sale.js";

function secondaryImage(product) {
  return (
    (product?.variants || [])
      .map((variant) => variant.image)
      .find((image) => image && image !== product.image) || null
  );
}

function realSizes(products) {
  const seen = new Set();
  const sizes = [];
  for (const product of products || []) {
    for (const variant of product.variants || []) {
      const size = String(variant.size || "").trim();
      if (!size || seen.has(size) || !/[x×*]/i.test(size)) continue;
      seen.add(size);
      sizes.push({ size, product });
      if (sizes.length >= 6) return sizes;
    }
  }
  return sizes;
}

function productItem(product, index, saleEndDate) {
  const shape =
    index % 11 === 7 ? "wide" : index % 9 === 5 ? "tall" : "standard";
  return {
    id: `product-${product.id}`,
    type: "product",
    shape,
    product: { ...product, secondaryImage: secondaryImage(product) },
    sale: getSaleSummary(product, { endDate: saleEndDate }),
  };
}

export function buildHomeFeed({
  products = [],
  categories = [],
  reviews = [],
  roomPhoto = "",
  saleEndDate = null,
} = {}) {
  const usableProducts = products.filter(
    (product) => product?.id && product?.image,
  );
  const usableCategories = categories.filter(
    (category) => category?.slug && category?.image,
  );
  const sizes = realSizes(usableProducts);
  const interludes = [];

  for (const review of reviews
    .filter((item) => item?.text && item?.name)
    .slice(0, 4)) {
    interludes.push({
      id: `review-${review.id}`,
      type: "review",
      shape: "standard",
      review,
    });
  }

  for (const category of usableCategories.slice(0, 6)) {
    interludes.push({
      id: `category-${category.id}`,
      type: "category",
      shape: interludes.length % 3 === 0 ? "wide" : "standard",
      title: category.name,
      image: category.image,
      href: `/shop?category=${encodeURIComponent(category.slug)}`,
    });
  }

  for (const { size, product } of sizes.slice(0, 4)) {
    interludes.push({
      id: `size-${product.id}-${size}`,
      type: "size",
      shape: "standard",
      title: size.replace(/\*/g, "×"),
      image: product.image,
      href: `/shop?size=${encodeURIComponent(size)}`,
    });
  }

  if (roomPhoto) {
    interludes.push({
      id: "room-living",
      type: "room",
      shape: "wide",
      title: "غرفة معيشة",
      image: roomPhoto,
      href: "/shop?room=living",
    });
  }

  if (usableProducts.length) {
    interludes.push({
      id: "custom-size-whatsapp",
      type: "custom",
      shape: "wide",
      title: "مقاس خاص لغرفتك",
      image: roomPhoto || usableProducts[0].image,
      href: "https://wa.me/972599085646?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%B3%D8%AC%D8%A7%D8%AF%D8%A9%20%D8%A8%D9%85%D9%82%D8%A7%D8%B3%20%D8%AE%D8%A7%D8%B5.",
    });
  }

  const feed = [];
  let interludeIndex = 0;
  usableProducts.forEach((product, index) => {
    feed.push(productItem(product, index, saleEndDate));
    if ((index + 1) % 7 === 0 && interludes.length) {
      feed.push(interludes[interludeIndex % interludes.length]);
      interludeIndex += 1;
    }
  });
  return feed;
}
