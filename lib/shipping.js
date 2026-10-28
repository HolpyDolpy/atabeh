// Delivery charges are estimates until the showroom confirms the address.
export const SHIPPING_ZONES = Object.freeze({
  PALESTINIAN_CITIES: 'palestinian_cities',
  JERUSALEM_INSIDE: 'jerusalem_inside'
});

export const SHIPPING_FEES = Object.freeze({
  [SHIPPING_ZONES.PALESTINIAN_CITIES]: 20,
  [SHIPPING_ZONES.JERUSALEM_INSIDE]: 75
});

const JERUSALEM_PATTERN = /القدس|أورشليم|اورشليم|jerusalem|al[ -]?quds|el[ -]?quds|ירושלים/i;

export function calculateShippingFee(shippingZone, city) {
  // If Jerusalem appears in the city field, never charge the ordinary-city rate.
  const resolvedZone = JERUSALEM_PATTERN.test(String(city || ''))
    ? SHIPPING_ZONES.JERUSALEM_INSIDE
    : shippingZone;
  const amount = SHIPPING_FEES[resolvedZone];
  if (!Number.isFinite(amount)) throw new Error('INVALID_SHIPPING_ZONE');
  return amount;
}
