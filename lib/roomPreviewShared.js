export function usableRoomPreviewImage(value) {
  const source = String(value || '').trim();
  if (!source || /^javascript:/i.test(source)) return '';
  if (source.startsWith('/') || /^https:\/\//i.test(source) || /^data:image\//i.test(source)) return source;
  return '';
}

export function getRoomPreviewImage({ roomPreviewImage = '', productImage = '' } = {}) {
  return usableRoomPreviewImage(roomPreviewImage) || usableRoomPreviewImage(productImage);
}
