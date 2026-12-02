// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authenticateWithEmail, toPublicUser } from '@/lib/server/authStore';
import { attachSessionCookie } from '@/lib/server/session';
import { checkRateLimit, getClientIp } from '@/lib/server/rateLimit';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 10;
const MAX_ATTEMPTS_PER_ACCOUNT = 5;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, MAX_ATTEMPTS_PER_IP, WINDOW_MS);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'TOO_MANY_REQUESTS', retryAfterSec: ipLimit.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';

    if (!email || !password) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }

    const acctLimit = checkRateLimit(`login:acct:${ip}:${email}`, MAX_ATTEMPTS_PER_ACCOUNT, WINDOW_MS);
    if (!acctLimit.allowed) {
      return NextResponse.json(
        { error: 'TOO_MANY_REQUESTS', retryAfterSec: acctLimit.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(acctLimit.retryAfterSec) } }
      );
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
