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
