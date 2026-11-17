function finitePrice(value) {
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

export function saleEndDate(product, fallbackEndDate = null) {
  const value = product?.saleEndsAt || product?.saleEndDate || product?.endsAt || fallbackEndDate;
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function productCurrentPrice(product) {
  const variantPrices = (product?.variants || [])
    .filter(variant => variant?.active !== false && (variant?.stock == null || Number(variant.stock) > 0))
    .map(variant => finitePrice(variant?.price))
    .filter(price => price !== null);
  if (variantPrices.length) return Math.min(...variantPrices);
  return finitePrice(product?.basePrice);
}

export function getSaleSummary(product, { currentPrice, previousPrice, endDate, now = new Date() } = {}) {
  const current = finitePrice(currentPrice ?? productCurrentPrice(product));
  const previous = finitePrice(previousPrice ?? product?.compareAt);
  const endsAt = saleEndDate(product, endDate);
  const activeByDate = !endsAt || endsAt.getTime() > new Date(now).getTime();
  if (!activeByDate || current === null || previous === null || previous <= current || previous <= 0) return null;
  const percent = discountPercent(current, previous);
  if (percent === null) return null;
  return {
    currentPrice: current,
    previousPrice: previous,
    savings: Math.max(0, previous - current),
    percent,
    percentValue: 100 * (previous - current) / previous,
    endsAt: endsAt ? endsAt.toISOString() : null,
    countdown: endsAt ? formatSaleCountdown(endsAt, now) : null
  };
}

export function isOnSale(product, now = new Date(), endDate = null) {
  return getSaleSummary(product, { now, endDate }) !== null;
}

export function isAlmostSoldOut(stock) {
  return Number.isInteger(stock) && stock > 0 && stock < 3;
}

export function allAvailableSizesLow(variants) {
  const available = (variants || []).filter(v => v.active !== false && Number.isInteger(v.stock) && v.stock > 0);
  return available.length > 0 && available.every(v => isAlmostSoldOut(v.stock));
}

// Discount badges are based on the product's published prices per square
// metre, not an arbitrary marketing label. Return null for invalid prices.
// Small real discounts show <1% instead of a misleading rounded 0%.
export function discountPercent(currentPrice, previousPrice) {
  const current = Number(currentPrice);
  const previous = Number(previousPrice);
  if (!Number.isFinite(current) || !Number.isFinite(previous) ||
      previous <= 0 || current < 0 || current >= previous) return null;
  const percent = 100 * (previous - current) / previous;
  return percent < 1 ? '<1' : String(Math.min(100, Math.round(percent)));
}

export function formatSaleCountdown(endDate, now = new Date()) {
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  const start = now instanceof Date ? now : new Date(now);
  const remaining = end.getTime() - start.getTime();
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const hours = Math.floor(remaining / 3_600_000);
  const days = Math.floor(hours / 24);
  const leftoverHours = hours % 24;
  if (days > 0) return `ينتهي خلال ${days} يوم${leftoverHours ? ` ${leftoverHours} س` : ''}`;
  const minutes = Math.max(1, Math.floor(remaining / 60_000));
  if (hours > 0) return `ينتهي خلال ${hours} س`;
  return `ينتهي خلال ${minutes} د`;
}

export function sortByHighestDiscount(products, endDate = null, now = new Date()) {
  return [...(products || [])].sort((a, b) => {
    const aSale = getSaleSummary(a, { endDate, now });
    const bSale = getSaleSummary(b, { endDate, now });
    return (bSale?.percentValue || 0) - (aSale?.percentValue || 0) || (bSale?.savings || 0) - (aSale?.savings || 0);
  });
}
