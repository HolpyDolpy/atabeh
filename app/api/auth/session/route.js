import { NextResponse } from 'next/server';
import { getSessionUser } from '../../../../lib/auth';

export const dynamic='force-dynamic';

export async function GET(){
  const user=await getSessionUser();
  return NextResponse.json(
    {authenticated:Boolean(user),role:user?.role||null},
    {headers:{'Cache-Control':'private, no-store, max-age=0'}}
  );
}
