import {NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {registerSchema} from '../../../../lib/validators';
import {clientIp,normalizeEmail,rateLimit,sameOriginOrThrow,sha256} from '../../../../lib/security';
import {hashPassword} from '../../../../lib/passwordHash';

const genericSuccess={ok:true,message:'إذا كان البريد متاحاً، تم إنشاء الحساب ويمكنك تسجيل الدخول.',redirectTo:'/login'};

export async function POST(request){
  try{sameOriginOrThrow(request)}catch{return NextResponse.json({error:'طلب غير مسموح.'},{status:403})}
  let form;
  try{form=Object.fromEntries(await request.formData())}catch{return NextResponse.json({error:'بيانات التسجيل غير صحيحة.'},{status:400})}
  const parsed=registerSchema.safeParse(form);
  if(!parsed.success)return NextResponse.json({error:'يرجى التأكد من جميع البيانات المدخلة.'},{status:400});
  const email=normalizeEmail(parsed.data.email),ipHash=sha256(clientIp(request));
  const [ipLimit,emailLimit]=await Promise.all([
    rateLimit(`register:${ipHash}`,{limit:5,windowMs:60*60*1000}),
    rateLimit(`register-email:${sha256(email)}`,{limit:3,windowMs:60*60*1000})
  ]);
  if(!ipLimit.allowed||!emailLimit.allowed)return NextResponse.json({error:'محاولات كثيرة. حاول مرة أخرى لاحقاً.'},{status:429});
  const passwordHash=await hashPassword(parsed.data.password);
  const existing=await prisma.user.findUnique({where:{email},select:{id:true}});
  if(existing)return NextResponse.json(genericSuccess,{status:202});
  try{
    await prisma.user.create({data:{email,name:parsed.data.name.trim(),phone:parsed.data.phone.trim(),passwordHash,role:'CUSTOMER',emailVerifiedAt:new Date()}});
    return NextResponse.json(genericSuccess,{status:201});
  }catch(error){
    if(error?.code==='P2002')return NextResponse.json(genericSuccess,{status:202});
    console.error('Register failed:',error);
    return NextResponse.json({error:'تعذر إنشاء الحساب حالياً.'},{status:503});
  }
}
