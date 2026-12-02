// src/app/api/auth/google/callback/route.ts
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, resolveAppOrigin } from '@/lib/server/requestAuth';
import { linkGoogleToUser, upsertUserFromGoogle } from '@/lib/server/authStore';
import {
  attachSessionCookie,
  getAuthCookieOptions,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
} from '@/lib/server/session';

export const dynamic = 'force-dynamic';

function redirectWithClearState(url: string): NextResponse {
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getAuthCookieOptions(0));
  return res;
}

export async function GET(req: NextRequest) {
  const origin = resolveAppOrigin(req);

  if (!isGoogleOAuthConfigured()) {
    return redirectWithClearState(`${origin}/?authError=google_not_configured`);
  }

  const errorParam = req.nextUrl.searchParams.get('error');
  if (errorParam) {
    return redirectWithClearState(`${origin}/?authError=google_cancelled`);
  }

  const code = req.nextUrl.searchParams.get('code');
  const stateParam = req.nextUrl.searchParams.get('state') ?? '';
  const stateCookie = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value ?? '';

  const stateBuf = Buffer.from(stateParam);
  const cookieBuf = Buffer.from(stateCookie);
  if (
    !code ||
    !stateParam ||
    stateBuf.length !== cookieBuf.length ||
    !crypto.timingSafeEqual(stateBuf, cookieBuf)
  ) {
    return redirectWithClearState(`${origin}/?authError=invalid_oauth_state`);
  }

  const mode = stateParam.startsWith('link:') ? 'link' : 'login';

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithClearState(`${origin}/?authError=google_token_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return redirectWithClearState(`${origin}/?authError=google_token_failed`);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      return redirectWithClearState(`${origin}/?authError=google_profile_failed`);
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified === false) {
      return redirectWithClearState(`${origin}/?authError=google_email_unverified`);
    }

    if (mode === 'link') {
      const currentUser = getSessionUser(req);
      if (!currentUser) {
        return redirectWithClearState(`${origin}/?authError=login_required_to_link`);
      }
      const linked = linkGoogleToUser(currentUser.id, {
        googleId: profile.sub,
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.picture,
      });
      if (linked.error === 'GOOGLE_ALREADY_LINKED') {
        return redirectWithClearState(`${origin}/?authError=google_already_linked`);
      }
      if (!linked.user) {
        return redirectWithClearState(`${origin}/?authError=google_link_failed`);
      }
      return redirectWithClearState(`${origin}/?googleLinked=1`);
    }

    const user = upsertUserFromGoogle({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture,
    });
    const res = redirectWithClearState(`${origin}/?googleSuccess=1`);
    attachSessionCookie(res, user.id);
    return res;
  } catch {
    return redirectWithClearState(`${origin}/?authError=google_callback_error`);
  }
}
