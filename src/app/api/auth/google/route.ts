// src/app/api/auth/google/route.ts
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, resolveAppOrigin } from '@/lib/server/requestAuth';
import { isGoogleOAuthConfigured, OAUTH_STATE_COOKIE_NAME } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = resolveAppOrigin(req);
  const mode = req.nextUrl.searchParams.get('mode') === 'link' ? 'link' : 'login';

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/?authError=google_not_configured`);
  }

  if (mode === 'link' && !getSessionUser(req)) {
    return NextResponse.redirect(`${origin}/?authError=login_required_to_link`);
  }

  const nonce = crypto.randomBytes(24).toString('hex');
  const stateToken = `${mode}:${nonce}`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!);
  authUrl.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('state', stateToken);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, stateToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  return res;
}
