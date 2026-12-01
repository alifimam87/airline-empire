// src/lib/server/requestAuth.ts
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from './session';
import { findUserById, type UserRecord } from './authStore';

/** Extract the currently authenticated user from the request session cookie. */
export function getSessionUser(req: NextRequest): UserRecord | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return findUserById(userId);
}

/** Resolve base URL for OAuth redirect URIs cleanly across localhost and reverse proxies. */
export function resolveAppOrigin(req: NextRequest): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  }
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'http';
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return req.nextUrl.origin;
}
