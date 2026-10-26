import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/db';
import { hashPasswordResetToken } from '../../../../lib/password-reset';
import { clientIp, rateLimit, sameOriginOrThrow, sha256 } from '../../../../lib/security';

const inputSchema = z.object({
  token: z.string().min(40).max(256).regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(8).max(200),
  confirmPassword: z.string().min(8).max(200)
}).refine(value => value.password === value.confirmPassword, { path: ['confirmPassword'] });

const invalidLink = { error: 'رابط إعادة التعيين غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً.' };

export async function POST(request) {
  try { sameOriginOrThrow(request); }
  catch { return NextResponse.json({ error: 'طلب غير مسموح.' }, { status: 403 }); }

  try {
    const rl = await rateLimit(`reset-password:${sha256(clientIp(request))}`, { limit: 10, windowMs: 60 * 60 * 1000 });
    if (!rl.allowed) return NextResponse.json({ error: 'محاولات كثيرة. حاول لاحقاً.' }, { status: 429 });

    const body = await request.json().catch(() => null);
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'تأكد من الرابط وأن كلمتي المرور متطابقتان وتحتويان على 8 أحرف على الأقل.' }, { status: 400 });
    }
    const { token, password } = parsed.data;
    const tokenHash = hashPasswordResetToken(token);
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, select: { id: true, expiresAt: true, userId: true } });
    if (!record || record.expiresAt <= new Date()) return NextResponse.json(invalidLink, { status: 400 });

    const passwordHash = await bcrypt.hash(password, 12);
    // Atomically consume the link, update the password, and revoke all active sessions.
    const consumed = await prisma.$transaction(async (tx) => {
      const result = await tx.passwordResetToken.deleteMany({
        where: { id: record.id, tokenHash, expiresAt: { gt: new Date() } }
      });
      if (result.count !== 1) return false;
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.passwordResetToken.deleteMany({ where: { userId: record.userId } });
      await tx.session.deleteMany({ where: { userId: record.userId } });
      return true;
    });

    if (!consumed) return NextResponse.json(invalidLink, { status: 400 });
    return NextResponse.json({ ok: true, redirectTo: '/login?reset=1' });
  } catch (error) {
    console.error('Reset password failed:', error);
    return NextResponse.json({ error: 'تعذر إعادة تعيين كلمة المرور حالياً.' }, { status: 503 });
  }
}
