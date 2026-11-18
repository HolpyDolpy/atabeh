import 'client-only';

const bumpCache = new Map();

function luminance(r, g, b) {
  return (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
}

function blur(values, width, height) {
  const output = new Float32Array(values.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let total = 0;
      let count = 0;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const nx = Math.max(0, Math.min(width - 1, x + ox));
          const ny = Math.max(0, Math.min(height - 1, y + oy));
          total += values[ny * width + nx];
          count += 1;
        }
      }
      output[y * width + x] = total / count;
    }
  }
  return output;
}

function makeBumpCanvas(source) {
  const sourceWidth = Number(source?.naturalWidth || source?.videoWidth || source?.width || 0);
  const sourceHeight = Number(source?.naturalHeight || source?.videoHeight || source?.height || 0);
  if (!sourceWidth || !sourceHeight || typeof document === 'undefined') return null;
  const width = 256;
  const height = Math.max(32, Math.round(width * sourceHeight / sourceWidth));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(source, 0, 0, width, height);
  let pixels;
  try { pixels = context.getImageData(0, 0, width, height).data; } catch { return null; }
  const luminances = new Float32Array(width * height);
  for (let index = 0; index < luminances.length; index += 1) {
    const offset = index * 4;
    luminances[index] = pixels[offset + 3] < 12 ? 0 : luminance(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
  }
  const softened = blur(blur(luminances, width, height), width, height);
  const output = new Uint8ClampedArray(pixels.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const left = luminances[y * width + Math.max(0, x - 1)];
      const right = luminances[y * width + Math.min(width - 1, x + 1)];
      const top = luminances[Math.max(0, y - 1) * width + x];
      const bottom = luminances[Math.min(height - 1, y + 1) * width + x];
      const sobel = Math.min(1, Math.hypot(right - left, bottom - top) * 2.4);
      const value = Math.round(Math.max(0, Math.min(1, softened[index] * 0.78 + sobel * 0.22)) * 255);
      const offset = index * 4;
      output[offset] = value;
      output[offset + 1] = value;
      output[offset + 2] = value;
      output[offset + 3] = 255;
    }
  }
  const bump = document.createElement('canvas');
  bump.width = width;
  bump.height = height;
  bump.getContext('2d').putImageData(new ImageData(output, width, height), 0, 0);
  return bump;
}

export function createRugBumpTexture(source, key = '') {
  const cacheKey = String(key || source?.currentSrc || source?.src || '');
  let canvas = bumpCache.get(cacheKey);
  if (!canvas) {
    canvas = makeBumpCanvas(source);
    if (canvas && cacheKey) bumpCache.set(cacheKey, canvas);
  }
  if (!canvas) return null;
  return { canvas, width: canvas.width, height: canvas.height };
}

export function getPileProfile(label = '') {
  const value = String(label || '').toLocaleLowerCase('ar');
  if (/شاج|shag|وبر|فراء/.test(value)) return { thicknessScale: 1.45, bumpScale: .12, roughness: .96, fringe: false };
  if (/يدوي|تقليدي|صوف|hand|traditional|wool/.test(value)) return { thicknessScale: 1.2, bumpScale: .075, roughness: .88, fringe: true };
  if (/موكيت|flat|بلاط|pvc/.test(value)) return { thicknessScale: .7, bumpScale: .035, roughness: .94, fringe: false };
  return { thicknessScale: 1, bumpScale: .055, roughness: .9, fringe: false };
}
