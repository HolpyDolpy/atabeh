import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../lib/auth';
import { prisma } from '../../../../../lib/db';
import { sameOriginOrThrow } from '../../../../../lib/security';
import { invalidateCatalog } from '../../../../../lib/cacheInvalidation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BATCH = 25;

export async function POST(request) {
  try { sameOriginOrThrow(request); }
  catch { return NextResponse.json({ error:'طلب غير مسموح.' }, { status:403 }); }

  if (!await requireAdmin()) {
    return NextResponse.json({ error:'غير مصرح.' }, { status:401 });
  }
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ error:'صيغة الطلب غير صحيحة.' }, { status:415 });
  }

  let payload;
  try { payload = await request.json(); }
  catch { return NextResponse.json({ error:'تعذر قراءة قائمة المنتجات.' }, { status:400 }); }

  const ids = payload?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_BATCH
    || ids.some(id => typeof id !== 'string' || !id.trim() || id.length > 100)
    || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error:`اختر من 1 إلى ${MAX_BATCH} منتجاً مختلفاً في كل دفعة.` }, { status:400 });
  }

  try {
    // The existing Product relations specify Cascade for variants and SetNull
    // for historical order items, preserving purchased names/prices on orders.
    // No R2 media objects are deleted; shared images remain available.
    const result = await prisma.product.deleteMany({ where:{ id:{ in:ids } } });
    if (result.count > 0) invalidateCatalog();
    return NextResponse.json({ ok:true, deleted:result.count });
  } catch (error) {
    console.error('bulk products delete failed', error);
    return NextResponse.json({ error:'تعذر حذف الدفعة. لم يتم تأكيد حذف أي عنصر إضافي.' }, { status:500 });
  }
}
