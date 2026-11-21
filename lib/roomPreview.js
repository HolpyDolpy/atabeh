import 'server-only';
import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getProductMediaStorage, putProductMedia } from './r2';
import { parseRoomPreview, setRoomPreview } from './variantDetails';

export { ROOM_PREVIEW_ROOMS } from './roomPreviewGeometry';

const PHOTOROOM_SEGMENT_URL = 'https://sdk.photoroom.com/v1/segment';
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

async function runtimeEnv() {
  try {
    const context = await getCloudflareContext({ async: true });
    return context?.env || {};
  } catch {
    return {};
  }
}

function contentTypeFor(value) {
  const type = String(value || '').split(';')[0].trim().toLowerCase();
  return IMAGE_TYPES.has(type) ? type : 'image/webp';
}

function extensionFor(contentType) {
  return contentType === 'image/png' ? 'png' : contentType === 'image/jpeg' || contentType === 'image/jpg' ? 'jpg' : 'webp';
}

function decodeDataImage(source) {
  const match = String(source || '').match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const bytes = new Uint8Array(Buffer.from(match[2], 'base64'));
  return { bytes, contentType: contentTypeFor(match[1]), extension: extensionFor(contentTypeFor(match[1])) };
}

function r2KeyFromSource(source, request) {
  let url;
  try { url = new URL(source, request.url); } catch { return null; }
  const marker = '/api/media/r2/';
  if (!url.pathname.startsWith(marker)) return null;
  return url.pathname.slice(marker.length).split('/').map((part) => decodeURIComponent(part)).join('/');
}

async function fetchBytes(url, request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const requestUrl = new URL(url, request.url);
    const requestOrigin = new URL(request.url).origin;
    if (requestUrl.protocol !== 'https:' && requestUrl.origin !== requestOrigin) throw new Error('ROOM_PREVIEW_SOURCE_PROTOCOL');
    const response = await fetch(requestUrl, { signal: controller.signal });
    if (!response.ok) throw new Error(`ROOM_PREVIEW_SOURCE_${response.status}`);
    const contentType = contentTypeFor(response.headers.get('content-type'));
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.byteLength || bytes.byteLength > MAX_SOURCE_BYTES) throw new Error('ROOM_PREVIEW_SOURCE_TOO_LARGE');
    return { bytes, contentType, extension: extensionFor(contentType) };
  } finally {
    clearTimeout(timeout);
  }
}

async function loadSource(source, request) {
  const embedded = decodeDataImage(source);
  if (embedded) {
    if (embedded.bytes.byteLength > MAX_SOURCE_BYTES) throw new Error('ROOM_PREVIEW_SOURCE_TOO_LARGE');
    return embedded;
  }

  const key = r2KeyFromSource(source, request);
  if (key) {
    const { bucket } = await getProductMediaStorage();
    const object = await bucket.get(key);
    if (!object) throw new Error('ROOM_PREVIEW_SOURCE_NOT_FOUND');
    const bytes = new Uint8Array(await object.arrayBuffer());
    if (!bytes.byteLength || bytes.byteLength > MAX_SOURCE_BYTES) throw new Error('ROOM_PREVIEW_SOURCE_TOO_LARGE');
    const contentType = contentTypeFor(object.httpMetadata?.contentType);
    return { bytes, contentType, extension: extensionFor(contentType) };
  }

  return fetchBytes(source, request);
}

export async function generateRoomPreview({ request, productId, source, gallery = [] }) {
  const cleanSource = String(source || '').trim();
  const existing = parseRoomPreview(gallery);
  if (existing?.image && existing.source === cleanSource) {
    return { image: existing.image, gallery, status: 'ready', reused: true };
  }

  const env = await runtimeEnv();
  const apiKey = String(env.PHOTOROOM_API_KEY || process.env.PHOTOROOM_API_KEY || '').trim();
  if (!apiKey || !cleanSource) return { image: '', gallery, status: 'not-configured' };

  try {
    const input = await loadSource(cleanSource, request);
    const form = new FormData();
    form.append('image_file', new Blob([input.bytes], { type: input.contentType }), `product-${productId}.${input.extension}`);
    form.append('format', 'webp');
    const response = await fetch(PHOTOROOM_SEGMENT_URL, { method: 'POST', headers: { 'x-api-key': apiKey }, body: form });
    if (!response.ok) throw new Error(`PHOTOROOM_${response.status}`);
    const outputType = contentTypeFor(response.headers.get('content-type'));
    const output = new Uint8Array(await response.arrayBuffer());
    if (!output.byteLength || output.byteLength > MAX_SOURCE_BYTES) throw new Error('PHOTOROOM_OUTPUT_INVALID');
    const hash = createHash('sha256').update(output).digest('hex').slice(0, 20);
    const stored = await putProductMedia(`images/room-previews/${productId}-${hash}.${extensionFor(outputType)}`, output, {
      contentType: outputType,
      metadata: { uploadedBy: 'atabeh-admin', kind: 'room-preview', source: cleanSource }
    });
    return { image: stored.url, gallery: setRoomPreview(gallery, stored.url, cleanSource), status: 'ready', reused: false };
  } catch (error) {
    console.error('Automatic room preview generation failed:', error?.message || error);
    return { image: '', gallery, status: 'failed' };
  }
}
