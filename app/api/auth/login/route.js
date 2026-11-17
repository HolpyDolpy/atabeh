import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { createSession } from '../../../../lib/auth';
import { loginSchema } from '../../../../lib/validators';
import { clientIp, normalizeEmail, rateLimit, sameOriginOrThrow, sha256 } from '../../../../lib/security';
import { beginRouteTiming } from '../../../../lib/routeTiming';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from '../../../../lib/passwordHash';

export async function POST(request){
  const endTiming=beginRouteTiming('/api/auth/login');
  try{
  try{
    try{sameOriginOrThrow(request);}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
    let form;
    try{form=Object.fromEntries(await request.formData())}
    catch{return NextResponse.json({error:'بيانات تسجيل الدخول غير صحيحة.'},{status:400})}
    const parsed=loginSchema.safeParse(form);
    if(!parsed.success) return NextResponse.json({error:'يرجى إدخال بريد إلكتروني صحيح وكلمة مرور من 8 أحرف على الأقل.'},{status:400});
    const ip=clientIp(request);
    const rl=await rateLimit(`login:${sha256(ip)}`,{limit:8,windowMs:15*60*1000});
    if(!rl.allowed) return NextResponse.json({error:'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.'},{status:429});
    const email=normalizeEmail(parsed.data.email);
    const emailLimit=await rateLimit(`login-email:${sha256(email)}`,{limit:8,windowMs:15*60*1000});
    if(!emailLimit.allowed) return NextResponse.json({error:'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.'},{status:429});
    const user=await prisma.user.findUnique({where:{email}});
    const verification=await verifyPassword(parsed.data.password,user?.passwordHash||DUMMY_PASSWORD_HASH);
    const adminIntent=form.intent==='admin';
    const authorized=Boolean(user&&verification.ok&&(!adminIntent||user.role==='ADMIN')&&(user.role==='ADMIN'||user.emailVerifiedAt));
    if(!authorized) return NextResponse.json({error:'البريد الإلكتروني أو كلمة المرور غير صحيحة.'},{status:401});
    if(verification.needsRehash){
      const passwordHash=await hashPassword(parsed.data.password);
      await prisma.user.update({where:{id:user.id},data:{passwordHash}});
    }
    await createSession(user.id,{ipHash:sha256(ip),userAgent:request.headers.get('user-agent')||''});
    return NextResponse.json({ok:true,redirectTo:user.role==='ADMIN'?'/admin':'/account'});
  }catch(error){
    console.error('Login database error:',error);
    return NextResponse.json({error:'قاعدة البيانات غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.'},{status:503});
  }
  }finally{endTiming()}
}
