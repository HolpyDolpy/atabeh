import { NextResponse } from 'next/server';

export function POST(){
  return NextResponse.json({error:'إنشاء حسابات العملاء غير متاح.'},{status:404});
}
