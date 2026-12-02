// src/lib/server/session.ts
import crypto from 'crypto';
import type { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'ae_session';
export const OAUTH_STATE_COOKIE_NAME = 'ae_oauth_state';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const MIN_AUTH_SECRET_LENGTH = 32;
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };

function isSecureEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    (process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ?? false)
  );
}

/**
 * Validate AUTH_SECRET at server startup (fails fast in production if missing or too short).
 */
export function validateAuthConfig(): void {
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    const secret = process.env.AUTH_SECRET?.trim() ?? '';
    if (secret.length < MIN_AUTH_SECRET_LENGTH) {
      throw new Error(
        'FATAL: Environment variable AUTH_SECRET wajib diisi di production (minimal 32 karakter acak). Server dihentikan.'
      );
    }
  }
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim() ?? '';
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      'AUTH_SECRET tidak valid atau belum diatur (minimal 32 karakter acak).'
    );
  }
  return secret;
}

/** Hash a plaintext password with a random 16-byte salt using scrypt. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, SCRYPT_OPTIONS).toString('hex');
  return `${salt}:${derived}`;
}

/** Verify a plaintext password against a stored "salt:hash" string. */
export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64, SCRYPT_OPTIONS);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getAuthSecret()).update(payloadB64).digest('base64url');
}

/** Create a signed session token for the given userId. */
export function createSessionToken(userId: string): string {
  const payload = { userId, exp: Date.now() + SESSION_TTL_MS };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${payloadB64}.${signPayload(payloadB64)}`;
}

/** Verify and decode a session token; returns userId or null if invalid/expired. */
export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  let expected: string;
  try {
    expected = signPayload(payloadB64);
  } catch {
    return null;
  }
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      userId?: string;
      exp?: number;
    };
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.userId;
  } catch {
    return null;
  }
}

export function getAuthCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: isSecureEnvironment(),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

/** Attach signed HttpOnly/Secure/SameSite=Lax session cookie to a NextResponse. */
export function attachSessionCookie(res: NextResponse, userId: string): void {
  res.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(userId),
    getAuthCookieOptions(SESSION_TTL_MS / 1000)
  );
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', getAuthCookieOptions(0));
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
