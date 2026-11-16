import { NextResponse } from 'next/server';

export function POST(){
  return NextResponse.json({error:'استعادة الحساب بالبريد غير متاحة.'},{status:404});
}
