export function usableRoomPreviewImage(value) {
  const source = String(value || '').trim();
  if (!source || /^javascript:/i.test(source)) return '';
  if (source.startsWith('/') || /^https:\/\//i.test(source) || /^data:image\//i.test(source)) return source;
  return '';
}

export function getRoomPreviewImage({ roomPreviewImage = '', productImage = '', variantImage = '' } = {}) {
  // A variant image is the only safe first choice: a product-level PhotoRoom
  // cutout may have been generated from a different colour or pattern.
  return usableRoomPreviewImage(variantImage)
    || usableRoomPreviewImage(roomPreviewImage)
    || usableRoomPreviewImage(productImage);
}
