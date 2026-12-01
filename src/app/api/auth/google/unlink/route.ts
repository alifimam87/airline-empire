// src/app/api/auth/google/unlink/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/requestAuth';
import { toPublicUser, unlinkGoogleFromUser } from '@/lib/server/authStore';

export async function POST(req: NextRequest) {
  const currentUser = getSessionUser(req);
  if (!currentUser) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const result = unlinkGoogleFromUser(currentUser.id);
  if (result.error || !result.user) {
    const status = result.error === 'SET_PASSWORD_FIRST' ? 400 : 404;
    return NextResponse.json({ error: result.error || 'UNLINK_FAILED' }, { status });
  }

  return NextResponse.json({ user: toPublicUser(result.user) });
}
