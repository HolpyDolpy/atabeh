export const CART_STORAGE_KEY = 'atabeh_cart';
export const FREE_SHIPPING_THRESHOLD = 1000;

export function cartItemKey(item) {
  return [
    item?.variantId || '',
    item?.customWidth || '',
    item?.customLength || '',
    item?.thickness || ''
  ].join('::');
}

export function readCart() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function writeCart(items) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('atabeh-cart-updated'));
}

export function mergeCartItem(items, item, replaceKey = '') {
  const next = replaceKey ? items.filter(current => cartItemKey(current) !== replaceKey) : [...items];
  const index = next.findIndex(current => cartItemKey(current) === cartItemKey(item));
  if (index === -1) return [...next, { ...item, quantity: Math.min(10, Number(item.quantity) || 1) }];
  next[index] = {
    ...next[index],
    ...item,
    quantity: Math.min(10, (Number(next[index].quantity) || 0) + (Number(item.quantity) || 1))
  };
  return next;
}

export function cartSubtotal(items) {
  return items.reduce((total, item) => total + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0), 0);
}

export function cartSavings(items) {
  return items.reduce((total, item) => {
    const oldTotal = Number(item.compareAtTotal);
    const currentTotal = Number(item.unitPrice) || 0;
    return total + (Number.isFinite(oldTotal) && oldTotal > currentTotal ? oldTotal - currentTotal : 0) * (Number(item.quantity) || 0);
  }, 0);
}

export function cartCount(items) {
  return items.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
}
