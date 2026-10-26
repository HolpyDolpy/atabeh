import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { createPasswordResetToken, RESET_TTL_MS } from '../../../../lib/password-reset';
import { sendPasswordResetEmail } from '../../../../lib/email';
import { clientIp, normalizeEmail, rateLimit, sameOriginOrThrow, sha256 } from '../../../../lib/security';

const genericMessage = 'إذا كان البريد الإلكتروني مرتبطاً بحساب، ستصلك رسالة لإعادة تعيين كلمة المرور.';

export async function POST(request) {
  try { sameOriginOrThrow(request); }
  catch { return NextResponse.json({ error: 'طلب غير مسموح.' }, { status: 403 }); }

  const ipHash = sha256(clientIp(request));
  try {
    const limit = await rateLimit(`forgot-password:${ipHash}`, { limit: 6, windowMs: 60 * 60 * 1000 });
    if (!limit.allowed) return NextResponse.json({ error: 'محاولات كثيرة. حاول لاحقاً.' }, { status: 429 });

    const body = await request.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: 'أدخل بريداً إلكترونياً صحيحاً.' }, { status: 400 });
    }

    const emailLimit = await rateLimit(`forgot-email:${sha256(email)}`, { limit: 3, windowMs: 60 * 60 * 1000 });
    if (!emailLimit.allowed) return NextResponse.json({ ok: true, message: genericMessage });

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, name: true } });
    if (user) {
      const { token, tokenHash } = createPasswordResetToken();
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + RESET_TTL_MS) } })
      ]);
      try {
        await sendPasswordResetEmail({ email: user.email, name: user.name, token });
      } catch (error) {
        // Do not reveal account existence through different HTTP responses.
        await prisma.passwordResetToken.deleteMany({ where: { tokenHash } }).catch(() => {});
        console.error('Failed to deliver password reset email:', error?.message || 'unknown');
      }
    }

    return NextResponse.json({ ok: true, message: genericMessage });
  } catch (error) {
    console.error('Forgot password request failed:', error);
    return NextResponse.json({ error: 'تعذر معالجة الطلب حالياً. حاول لاحقاً.' }, { status: 503 });
  }
}
