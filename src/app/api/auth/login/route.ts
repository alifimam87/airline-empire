// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authenticateWithEmail, toPublicUser } from '@/lib/server/authStore';
import { attachSessionCookie } from '@/lib/server/session';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';

    if (!email || !password) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }

    const { user, error } = authenticateWithEmail(email, password);
    if (error || !user) {
      const status = error === 'GOOGLE_ONLY_ACCOUNT' ? 403 : 401;
      return NextResponse.json({ error: error || 'INVALID_CREDENTIALS' }, { status });
    }

    const res = NextResponse.json({ user: toPublicUser(user) });
    attachSessionCookie(res, user.id);
    return res;
  } catch {
    return NextResponse.json({ error: 'LOGIN_FAILED' }, { status: 500 });
  }
}
