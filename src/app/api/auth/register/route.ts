// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { registerWithEmail, toPublicUser } from '@/lib/server/authStore';
import { attachSessionCookie } from '@/lib/server/session';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { name?: string; email?: string; password?: string };
    const name = (body.name ?? '').trim();
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';

    if (name.length < 2) {
      return NextResponse.json({ error: 'NAME_TOO_SHORT' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'INVALID_EMAIL' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'PASSWORD_TOO_SHORT' }, { status: 400 });
    }

    const user = registerWithEmail(name, email, password);
    const res = NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
    attachSessionCookie(res, user.id);
    return res;
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      return NextResponse.json({ error: 'EMAIL_EXISTS' }, { status: 409 });
    }
    return NextResponse.json({ error: 'REGISTER_FAILED' }, { status: 500 });
  }
}
