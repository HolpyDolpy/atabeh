const buckets = new Map();

function allowedOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

function rateLimited(request) {
  const key = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'anonymous';
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now - current.startedAt > 60_000) {
    buckets.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > 5;
}

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!allowedOrigin(request) || rateLimited(request)) return new Response(null, { status: 429 });
  try {
    const body = await request.json();
    const code = String(body?.code || 'unknown').replace(/[^a-z0-9_:-]/gi, '').slice(0, 64) || 'unknown';
    console.warn(`[client-error] ${code}`);
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}

