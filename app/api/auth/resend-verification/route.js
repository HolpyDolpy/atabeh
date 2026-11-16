import { NextResponse } from 'next/server';

export function POST(){
  return NextResponse.json({error:'تأكيد بريد العملاء غير متاح.'},{status:404});
}
