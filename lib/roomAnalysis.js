export const ROOM_ANALYSIS_MAX_EDGE = 640;

const ANALYSIS_TIMEOUT_MS = 9000;

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function polygonContains(x, y, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const current = polygon[index];
    const before = polygon[previous];
    const crosses = (current.y > y) !== (before.y > y)
      && x < ((before.x - current.x) * (y - current.y)) / (before.y - current.y) + current.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function normalizedFloorPolygon(horizon) {
  return [
    { x: 0.06, y: horizon },
    { x: 0.94, y: horizon },
    { x: 1.04, y: 1.02 },
    { x: -0.04, y: 1.02 }
  ];
}

/**
 * Small, dependency-free fallback used by the worker and by tests. It is
 * intentionally conservative: a flat/empty photo gets a low confidence and
 * stays in the existing manual calibration flow.
 */
export function estimateRoomGeometry({ data, width, height }) {
  const pixels = data instanceof Uint8ClampedArray ? data : new Uint8ClampedArray(data || []);
  const safeWidth = Math.max(1, Math.floor(finite(width, 1)));
  const safeHeight = Math.max(1, Math.floor(finite(height, 1)));
  const luminance = (index) => (pixels[index] * 0.2126) + (pixels[index + 1] * 0.7152) + (pixels[index + 2] * 0.0722);
  const rowEdges = [];
  let total = 0;
  let totalSquared = 0;
  let sharpness = 0;
  for (let y = 0; y < safeHeight; y += 1) {
    let rowEdge = 0;
    for (let x = 0; x < safeWidth; x += 1) {
      const index = (y * safeWidth + x) * 4;
      const value = luminance(index);
      total += value;
      totalSquared += value * value;
      if (x > 0) rowEdge += Math.abs(value - luminance(index - 4));
      if (y > 0) sharpness += Math.abs(value - luminance(index - safeWidth * 4));
    }
    rowEdges.push(rowEdge / Math.max(1, safeWidth - 1));
  }
  const count = safeWidth * safeHeight;
  const mean = total / count;
  const contrast = Math.sqrt(Math.max(0, (totalSquared / count) - (mean * mean)));
  const lowerStart = Math.floor(safeHeight * 0.58);
  const candidates = [];
  for (let y = Math.floor(safeHeight * 0.4); y <= Math.floor(safeHeight * 0.72); y += Math.max(1, Math.floor(safeHeight * 0.02))) {
    let floorMean = 0;
    let floorCount = 0;
    for (let row = Math.max(y, lowerStart); row < safeHeight; row += Math.max(1, Math.floor(safeHeight / 32))) {
      for (let x = Math.floor(safeWidth * 0.18); x < Math.floor(safeWidth * 0.82); x += Math.max(1, Math.floor(safeWidth / 40))) {
        floorMean += luminance((row * safeWidth + x) * 4);
        floorCount += 1;
      }
    }
    const bandMean = floorMean / Math.max(1, floorCount);
    const score = rowEdges[y] + Math.abs(bandMean - mean) * 0.16 + (y / safeHeight) * 4;
    candidates.push({ y, score });
  }
  candidates.sort((left, right) => right.score - left.score);
  const selected = candidates[0] || { y: Math.round(safeHeight * 0.56), score: 0 };
  const horizon = clamp(selected.y / safeHeight, 0.42, 0.7);
  const floorPolygon = normalizedFloorPolygon(horizon);

  let floorPixels = 0;
  let bottomPixels = 0;
  let foregroundPixels = 0;
  let floorRed = 0;
  let floorGreen = 0;
  let floorBlue = 0;
  for (let y = 0; y < safeHeight; y += 1) {
    for (let x = 0; x < safeWidth; x += 1) {
      const nx = x / Math.max(1, safeWidth - 1);
      const ny = y / Math.max(1, safeHeight - 1);
      if (!polygonContains(nx, ny, floorPolygon)) continue;
      const index = (y * safeWidth + x) * 4;
      floorPixels += 1;
      if (ny > 0.8) {
        bottomPixels += 1;
        floorRed += pixels[index];
        floorGreen += pixels[index + 1];
        floorBlue += pixels[index + 2];
      }
    }
  }
  const floorSampleCount = Math.max(1, bottomPixels);
  const floorColor = { r: floorRed / floorSampleCount, g: floorGreen / floorSampleCount, b: floorBlue / floorSampleCount };
  const foreground = new Uint8ClampedArray(safeWidth * safeHeight);
  const threshold = clamp(38 - contrast * 0.08, 22, 42);
  for (let y = Math.floor(horizon * safeHeight); y < safeHeight - 1; y += 1) {
    for (let x = 1; x < safeWidth - 1; x += 1) {
      const nx = x / Math.max(1, safeWidth - 1);
      const ny = y / Math.max(1, safeHeight - 1);
      if (!polygonContains(nx, ny, floorPolygon)) continue;
      const index = (y * safeWidth + x) * 4;
      const colorDistance = Math.hypot(pixels[index] - floorColor.r, pixels[index + 1] - floorColor.g, pixels[index + 2] - floorColor.b);
      const edge = Math.max(
        Math.abs(luminance(index) - luminance(index - 4)),
        Math.abs(luminance(index) - luminance(index + safeWidth * 4))
      );
      if (colorDistance > threshold * 2.2 && edge > 10 && ny < 0.94) foreground[y * safeWidth + x] = 230;
    }
  }
  // Remove isolated pixels and soften the remaining boundary without a large
  // segmentation dependency. Furniture-sized regions survive this pass.
  for (let y = 1; y < safeHeight - 1; y += 1) {
    for (let x = 1; x < safeWidth - 1; x += 1) {
      const offset = y * safeWidth + x;
      if (!foreground[offset]) continue;
      let neighbours = 0;
      for (let row = -1; row <= 1; row += 1) for (let column = -1; column <= 1; column += 1) {
        if (foreground[offset + row * safeWidth + column]) neighbours += 1;
      }
      if (neighbours < 3) foreground[offset] = 0;
    }
  }
  for (let index = 0; index < foreground.length; index += 1) if (foreground[index]) foregroundPixels += 1;

  const floorFraction = floorPixels / count;
  const bottomFraction = bottomPixels / count;
  const brightnessScore = 1 - Math.min(1, Math.abs(mean - 128) / 150);
  const detailScore = sharpness / count;
  let confidence = clamp(
    (floorFraction > 0.18 ? 0.28 : 0)
      + (bottomFraction > 0.08 ? 0.22 : 0)
      + (contrast > 16 ? 0.2 : contrast / 80)
      + (selected.score > 10 ? 0.18 : selected.score / 55)
      + brightnessScore * 0.12
      - (mean < 12 || mean > 248 ? 0.35 : 0),
    0,
    1
  );
  if (contrast < 10 || detailScore < 2) confidence = Math.min(confidence, 0.35);
  const lightX = clamp((floorColor.r - floorColor.b) / 255, -1, 1);
  return {
    width: safeWidth,
    height: safeHeight,
    floorCorners: floorPolygon,
    floorMask: floorPolygon,
    floorSize: { width: 4.4, length: 5.4 },
    initial: { x: 0, z: 3.55, rotation: 0 },
    foregroundAlpha: foreground,
    lighting: {
      mean: Math.round(mean),
      contrast: Math.round(contrast),
      temperature: Math.round(lightX * 100),
      direction: Math.round(135 - lightX * 20),
      exposure: Number((brightnessScore * 0.7).toFixed(2))
    },
    confidence: Number(confidence.toFixed(3)),
    stats: { floorFraction: Number(floorFraction.toFixed(3)), foregroundFraction: Number((foregroundPixels / count).toFixed(3)), sharpness: Math.round(detailScore) }
  };
}

function makeWorker() {
  if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function') return null;
  const source = `const clamp=${clamp.toString()}; const finite=${finite.toString()}; const polygonContains=${polygonContains.toString()}; const normalizedFloorPolygon=${normalizedFloorPolygon.toString()}; self.onmessage=(${estimateRoomGeometry.toString()});`;
  const blobUrl = URL.createObjectURL(new Blob([`${source}\nself.onmessage = (event) => { try { const result = estimateRoomGeometry(event.data); self.postMessage(result, result.foregroundAlpha ? [result.foregroundAlpha.buffer] : []); } catch (error) { self.postMessage({ error: error.message || 'ROOM_ANALYSIS_FAILED' }); } };`], { type: 'text/javascript' }));
  const worker = new Worker(blobUrl);
  worker.__atabehBlobUrl = blobUrl;
  return worker;
}

function decodeForAnalysis(source, width, height) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      try {
        const scale = Math.min(1, ROOM_ANALYSIS_MAX_EDGE / Math.max(width, height));
        const targetWidth = Math.max(1, Math.round(width * scale));
        const targetHeight = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('ROOM_ANALYSIS_CANVAS');
        context.drawImage(image, 0, 0, targetWidth, targetHeight);
        const pixels = context.getImageData(0, 0, targetWidth, targetHeight).data;
        canvas.width = 0;
        canvas.height = 0;
        image.src = '';
        resolve({ data: new Uint8ClampedArray(pixels), width: targetWidth, height: targetHeight });
      } catch (error) { reject(error); }
    };
    image.onerror = () => reject(new Error('ROOM_ANALYSIS_DECODE'));
    image.src = source;
  });
}

export async function analyzeRoomPhoto(source, width, height, onProgress = () => {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') throw new Error('ROOM_ANALYSIS_BROWSER_ONLY');
  onProgress({ step: 1, total: 3, label: 'نجهّز الصورة…' });
  const pixels = await decodeForAnalysis(source, width, height);
  onProgress({ step: 2, total: 3, label: 'نحدد الأرض والأثاث…' });
  const worker = makeWorker();
  const fallbackPixels = new Uint8ClampedArray(pixels.data);
  const fallback = () => estimateRoomGeometry({ data: fallbackPixels, width: pixels.width, height: pixels.height });
  let result;
  if (!worker) {
    result = fallback();
  } else {
    result = await new Promise((resolve) => {
      let settled = false;
      const finish = (value) => { if (settled) return; settled = true; resolve(value); };
      const timer = window.setTimeout(() => finish(fallback()), ANALYSIS_TIMEOUT_MS);
      worker.onmessage = (event) => {
        window.clearTimeout(timer);
        finish(event.data?.error ? fallback() : event.data);
      };
      worker.onerror = () => { window.clearTimeout(timer); finish(fallback()); };
      worker.postMessage({ data: pixels.data, width: pixels.width, height: pixels.height }, [pixels.data.buffer]);
    });
    worker.terminate();
    if (worker.__atabehBlobUrl) URL.revokeObjectURL(worker.__atabehBlobUrl);
  }
  onProgress({ step: 3, total: 3, label: 'نضبط الإضاءة والمقاس…' });
  return result;
}

export function alphaMaskToDataUrl(alpha, width, height) {
  if (typeof document === 'undefined' || !alpha?.length) return '';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return '';
  const image = context.createImageData(width, height);
  for (let index = 0; index < alpha.length; index += 1) {
    const target = index * 4;
    image.data[target] = 255;
    image.data[target + 1] = 255;
    image.data[target + 2] = 255;
    image.data[target + 3] = alpha[index];
  }
  context.putImageData(image, 0, 0);
  const result = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return result;
}
