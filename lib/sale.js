export function isOnSale(product) {
  const current = Number(product?.basePrice);
  const previous = Number(product?.compareAt);
  return product?.compareAt != null && Number.isFinite(current) && Number.isFinite(previous) && previous > current && current >= 0;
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
