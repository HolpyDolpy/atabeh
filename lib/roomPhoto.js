export const ROOM_IMAGE_MAX_EDGE = 1600;
export const ROOM_IMAGE_LOW_MEMORY_MAX_EDGE = 1280;

function isHeicLike(file) {
  return /\.(?:heic|heif)$/i.test(file?.name || '');
}

export function isSupportedRoomPhoto(file) {
  return Boolean(file && (String(file.type || '').startsWith('image/') || isHeicLike(file)));
}

function getSafeMaxEdge() {
  if (typeof navigator === 'undefined') return ROOM_IMAGE_MAX_EDGE;
  const memory = Number(navigator.deviceMemory);
  const cores = Number(navigator.hardwareConcurrency);
  return (Number.isFinite(memory) && memory > 0 && memory <= 2)
    || (Number.isFinite(cores) && cores > 0 && cores <= 4)
    ? ROOM_IMAGE_LOW_MEMORY_MAX_EDGE
    : ROOM_IMAGE_MAX_EDGE;
}

function decodeImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = async () => {
      if (typeof image.decode === 'function') {
        try { await image.decode(); } catch { /* onload already confirmed a usable decode */ }
      }
      resolve(image);
    };
    image.onerror = () => reject(new Error('ROOM_IMAGE_DECODE'));
    image.src = url;
  });
}

function canvasBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}

/**
 * Decode a user room photo once and immediately replace it with a bounded JPEG.
 * createImageBitmap applies EXIF orientation in browsers that support the option;
 * the <img> fallback lets Safari apply its native EXIF handling instead.
 */
export async function downscaleRoomPhoto(file, maxEdge = getSafeMaxEdge()) {
  if (!isSupportedRoomPhoto(file)) throw new Error('ROOM_IMAGE_UNSUPPORTED');
  const sourceUrl = URL.createObjectURL(file);
  let bitmap = null;
  let image = null;
  let canvas = null;
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch {
        bitmap = null;
      }
    }
    if (!bitmap) image = await decodeImage(sourceUrl);
    const sourceWidth = bitmap?.width || image?.naturalWidth || 0;
    const sourceHeight = bitmap?.height || image?.naturalHeight || 0;
    if (!sourceWidth || !sourceHeight) throw new Error('ROOM_IMAGE_DECODE');
    const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('ROOM_IMAGE_CANVAS');
    context.drawImage(bitmap || image, 0, 0, width, height);
    const blob = await canvasBlob(canvas);
    if (!blob) throw new Error('ROOM_IMAGE_ENCODE');
    return { url: URL.createObjectURL(blob), width, height, blobSize: blob.size };
  } finally {
    bitmap?.close?.();
    if (image) image.src = '';
    URL.revokeObjectURL(sourceUrl);
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

