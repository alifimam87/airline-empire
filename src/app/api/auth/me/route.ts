// src/app/api/auth/me/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/requestAuth';
import { toPublicUser } from '@/lib/server/authStore';
import { isGoogleOAuthConfigured } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getSessionUser(req);
  return NextResponse.json({
    user: user ? toPublicUser(user) : null,
    googleConfigured: isGoogleOAuthConfigured(),
  });
}
