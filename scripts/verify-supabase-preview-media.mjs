// Read-only Cloudflare Preview image availability check.
// The input contains only public paths assembled from Supabase (never raw media bytes).
import { readFileSync } from 'node:fs';

const input = process.argv[2];
const base = process.env.ATABEH_HYPERDRIVE_PREVIEW_URL;
if (!input || !base || !base.includes('preview-v4-atabeh-store-staging.') ||
    base.includes('atabeh.ps')) {
  throw Error('An isolated Hyperdrive preview URL and an input file are required');
}

const items = readFileSync(input, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
  const separator = line.indexOf('|');
  const kind = line.slice(0, separator);
  const path = line.slice(separator + 1);
  if (!['r2', 'legacy'].includes(kind) || !path.startsWith('/api/media/')) {
    throw Error('Invalid audit input');
  }
  return { kind, path };
});

const errors = [];
let successR2 = 0;
let successLegacy = 0;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function probe(item) {
  let lastFailure;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const url = new URL(item.path, base);
      const response = await fetch(url, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(25000),
        headers: { 'user-agent': 'Atabeh-hyperdrive-readonly-media-audit/1.0' }
      });
      const type = (response.headers.get('content-type') || '').toLowerCase();
      const length = Number(response.headers.get('content-length') || 0);
      if (response.status === 200 && /^(image|video)\//.test(type) && length > 0) {
        if (item.kind === 'r2') successR2++;
        else successLegacy++;
        return;
      }
      lastFailure = { kind: item.kind, path: item.path, status: response.status, type, length };
      if (![429, 500, 502, 503, 504].includes(response.status)) break;
    } catch (error) {
      lastFailure = { kind: item.kind, path: item.path, error: error?.name || 'request-failed' };
    }
    if (attempt < 4) await sleep(1000 * attempt);
  }
  errors.push(lastFailure);
}

for (let offset = 0; offset < items.length; offset += 2) {
  await Promise.all(items.slice(offset, offset + 2).map(probe));
}

console.log('Read-only Cloudflare Hyperdrive preview image checks:');
console.log('R2 images OK:', successR2);
console.log('Embedded-media proxy images OK:', successLegacy);
console.log('Failed images:', errors.length);
if (errors.length) {
  for (const error of errors.slice(0, 15)) {
    // Image URLs and IDs are public-facing. No tokens or passwords are logged.
    console.error(JSON.stringify(error));
  }
  process.exitCode = 1;
} else {
  console.log('MEDIA PASS: all sampled publicly accessible catalog images return valid image responses.');
}
