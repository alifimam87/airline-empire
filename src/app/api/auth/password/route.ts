// src/app/api/auth/password/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/requestAuth';
import { toPublicUser, updateUserPassword } from '@/lib/server/authStore';

export async function POST(req: NextRequest) {
  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const body = (await req.json()) as { password?: string };
  const password = body.password ?? '';
  if (password.length < 6) {
    return NextResponse.json({ error: 'PASSWORD_TOO_SHORT' }, { status: 400 });
  }
  const updated = updateUserPassword(user.id, password);
  if (!updated) {
    return NextResponse.json({ error: 'USER_NOT_FOUND' }, { status: 404 });
  }
  return NextResponse.json({ user: toPublicUser(updated) });
}
