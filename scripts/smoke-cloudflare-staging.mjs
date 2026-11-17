import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const releaseConfig=JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
const expectSupabase=releaseConfig.vars?.ATABEH_DB_PROVIDER==='supabase' && releaseConfig.vars?.ATABEH_SUPABASE_CUTOVER_APPROVED==='2026-11-02';

const base = String(process.env.STAGING_URL || '').replace(/\/$/, '');
const expectedAfter = Date.parse(process.env.EXPECTED_DEPLOY_AFTER || '');
if (!base || !Number.isFinite(expectedAfter)) {
  throw new Error('STAGING_URL and EXPECTED_DEPLOY_AFTER are required');
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const failures = [];

async function request(path, options = {}) {
  return fetch(base + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
    ...options,
    headers: { 'user-agent': 'atabeh-staging-smoke/1.0', ...(options.headers || {}) }
  });
}

async function waitForCurrentDeployment() {
  for (let attempt = 1; attempt <= 42; attempt++) {
    try {
      const response = await request('/api/health/version');
      const value = response.ok ? await response.json() : null;
      const deployedAt = Date.parse(value?.timestamp || '');
      if (response.headers.get('x-atabeh-fast-path') === 'version' &&
          Number.isFinite(deployedAt) && deployedAt >= expectedAfter) {
        console.log(`Staging version ${value.id} deployed at ${value.timestamp}`);
        return;
      }
    } catch {}
    if (attempt < 42) await sleep(10_000);
  }
  throw new Error('Timed out waiting for the Cloudflare deployment for this commit');
}

async function expectStatus(label, path, expected, options) {
  try {
    const response = await request(path, options);
    assert.equal(response.status, expected);
    console.log(`PASS ${label}: ${response.status}`);
    return response;
  } catch (error) {
    failures.push(`${label}: ${error.message}`);
    console.error(`FAIL ${label}: ${error.message}`);
    return null;
  }
}

await waitForCurrentDeployment();


const robots = await expectStatus('robots.txt', '/robots.txt', 200);
if (robots) {
  try {
    const content = await robots.text();
    assert.match(content, /^Allow:\s*\/api\/media\/?\s*$/mi, 'public media must be crawlable');
    assert.match(content, /^Disallow:\s*\/api\/?\s*$/mi, 'private APIs must remain disallowed');
    assert.match(content, /https:\/\/atabeh\.ps\/sitemap\.xml/i, 'sitemap must use production domain');
  } catch (error) { failures.push(`robots policy: ${error.message}`); }
}

for (const [path, expectedType] of [
  ['/favicon.png', 'image/png'],
  ['/manar-favicon.png', 'image/png'],
  ['/images/logo.webp', 'image/webp'],
  ['/images/room-living.webp', 'image/webp']
]) {
  const response = await expectStatus(`public search asset ${path}`, path, 200);
  if (!response) continue;
  try {
    assert.equal((response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), expectedType);
    const data = new Uint8Array(await response.arrayBuffer());
    assert.ok(data.length > 100, 'image payload is unexpectedly small');
    if (expectedType === 'image/webp') {
      assert.equal(new TextDecoder().decode(data.slice(0, 4)), 'RIFF');
      assert.equal(new TextDecoder().decode(data.slice(8, 12)), 'WEBP');
    } else {
      assert.deepEqual([...data.slice(0, 4)], [137, 80, 78, 71]);
    }
  } catch (error) { failures.push(`search asset ${path}: ${error.message}`); }
}

const session = await expectStatus('anonymous session', '/api/auth/session', 200);
if (session) {
  try {
    assert.equal(session.headers.get('x-atabeh-fast-path'), 'anonymous-session');
    assert.deepEqual(await session.json(), { authenticated: false, role: null });
  } catch (error) { failures.push(`anonymous session payload: ${error.message}`); }
}

const pagePaths = ['/', '/shop', '/sale', '/cart', '/checkout', '/login', '/register', '/about', '/contact', '/business-info', '/carpets-nablus', '/locations/yafa', '/locations/granada'];
let shopHtml = '';
for (const path of pagePaths) {
  const response = await expectStatus(`page ${path}`, path, 200, { headers: { accept: 'text/html' } });
  if (path === '/shop' && response) shopHtml = await response.text();
}

// Google currently shows some obsolete "Atabeh Royal Carpet" search snippets.
// Confirm the rendered HTML HEAD provides a page-specific official name,
// canonical URL, and fresh social preview rather than just root metadata.
for (const path of ['/returns','/about','/sale','/contact']) {
  try {
    let response;
    for (let attempt=1;attempt<=3;attempt++) {
      response=await request(path,{headers:{accept:'text/html'}});
      if(response.status!==503 || attempt===3)break;
      await sleep(attempt*1000);
    }
    assert.equal(response.status,200);
    const html=await response.text();
    const head=html.split('</head>')[0];
    const title=head.match(/<title>([^<]+)<\/title>/i)?.[1]||'';
    assert.ok(title.includes('Manar Al Atabeh Carpets'), `Brand missing from HTML title ${path}: ${title}`);
    assert.ok(!title.includes('Atabeh Royal'), `Old search title still present ${path}`);
    assert.ok(title!=='' && title!== 'Manar Al Atabeh Carpets | منار العتبة للسجاد والموكيت في نابلس', `Page title is not specific ${path}`);
    assert.ok(head.includes(`https://atabeh.ps${path}`), `Canonical URL missing ${path}`);
    assert.ok(!head.includes('Atabeh Royal Carpet'), `Old brand in head ${path}`);
    console.log(`PASS Google SEO <head> ${path}: ${title}`);
  } catch (error) {
    failures.push(`Google SEO head ${path}: ${error.message}`);
  }
}

const productMatch = shopHtml.match(/href=["'](\/product\/[a-zA-Z0-9_-]{1,120})["']/);
if (productMatch) {
  await expectStatus('product detail', productMatch[1], 200, { headers: { accept: 'text/html' } });
  const cachedProduct = await expectStatus('cached product detail', productMatch[1], 200, { headers: { accept: 'text/html' } });
  if (!['HIT', 'R2'].includes(cachedProduct?.headers.get('x-atabeh-edge-cache'))) {
    console.warn('WARN product detail edge cache: first repeat was not a HIT/R2; cache fill can be asynchronous or regional');
  }
} else {
  failures.push('product detail: no product link was present on /shop');
}

for (const [path, phone] of [
  ['/locations/yafa', '0599 085 646'],
  ['/locations/granada', '0594 393 930'],
  ['/business-info', 'Manar Al Atabeh Carpets']
]) {
  try {
    let response;
    for (let attempt=1; attempt<=3; attempt++) {
      response = await request(path, { headers: { accept: 'text/html' } });
      if (response.status!==503 || attempt===3) break;
      await sleep(1200*attempt);
    }
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(phone), `Missing ${phone} on ${path}`);
    console.log(`PASS SEO location ${path}`);
  } catch (error) { failures.push(`SEO location ${path}: ${error.message}`); }
}

const cachedShop = await expectStatus('cached shop', '/shop', 200, { headers: { accept: 'text/html' } });
if (!['HIT', 'R2'].includes(cachedShop?.headers.get('x-atabeh-edge-cache'))) {
  failures.push('shop edge cache: expected HIT or R2');
}

const admin = await expectStatus('anonymous admin redirect', '/admin', 307);
if (admin) {
  try {
    assert.equal(admin.headers.get('x-atabeh-fast-path'), 'anonymous-admin-page');
    assert.equal(new URL(admin.headers.get('location')).pathname, '/login');
  } catch (error) { failures.push(`anonymous admin redirect headers: ${error.message}`); }
}
await expectStatus('anonymous admin API', '/api/admin/products', 401, { method: 'POST', body: 'x' });

const formHeaders = { 'content-type': 'application/x-www-form-urlencoded' };
await expectStatus('login validation', '/api/auth/login', 400, { method: 'POST', headers: formHeaders, body: '' });
await expectStatus('registration validation', '/api/auth/register', 400, { method: 'POST', headers: formHeaders, body: '' });
await expectStatus('checkout validation', '/api/checkout', 400, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
});

const health = await expectStatus('database health', '/api/health/database', 200);
if (health) {
  try { assert.equal((await health.json()).ok, true); }
  catch (error) { failures.push(`database health payload: ${error.message}`); }
}

if (expectSupabase) {
  try {
    const resp=await request('/api/health/database?backend=1');
    assert.equal(resp.status,200);
    const json=await resp.json();
    assert.equal(json.ok,true);
    assert.equal(json.provider,'supabase');
    console.log('PASS production Cloudflare Worker reads Supabase through Hyperdrive');
  } catch (error) { failures.push('Supabase provider: '+error.message); }
}

let cacheHits = 0;
for (let index = 0; index < 8; index++) {
  const response = await expectStatus(`cached homepage ${index + 1}`, '/', 200, { headers: { accept: 'text/html' } });
  if (['HIT', 'R2'].includes(response?.headers.get('x-atabeh-edge-cache'))) cacheHits++;
}
if (cacheHits < 6) failures.push(`homepage edge cache: expected at least 6 hits, observed ${cacheHits}`);

for (let index = 0; index < 8; index++) {
  const response = await expectStatus(`fast session ${index + 1}`, '/api/auth/session', 200);
  if (response?.headers.get('x-atabeh-fast-path') !== 'anonymous-session') {
    failures.push(`fast session ${index + 1}: fast-path header missing`);
  }
}

if (failures.length) {
  console.error('\nStaging smoke failures:\n- ' + failures.join('\n- '));
  process.exitCode = 1;
} else {
  console.log('\nAll Cloudflare staging smoke checks passed.');
}
