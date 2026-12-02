// src/app/api/auth/profile/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/requestAuth';
import { toPublicUser, updateUserAvatar } from '@/lib/server/authStore';

export const dynamic = 'force-dynamic';

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_DATA_URL_LENGTH = 350_000; // ~260 KB binary

export async function POST(req: NextRequest) {
  const sessionUser = getSessionUser(req);
  if (!sessionUser) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { avatarUrl?: string | null };
    const { avatarUrl } = body;

    if (avatarUrl !== null && avatarUrl !== undefined) {
      if (
        typeof avatarUrl !== 'string' ||
        avatarUrl.length > MAX_AVATAR_DATA_URL_LENGTH ||
        !DATA_IMAGE_REGEX.test(avatarUrl)
      ) {
        return NextResponse.json({ error: 'INVALID_IMAGE' }, { status: 400 });
      }
    }

    const updated = updateUserAvatar(sessionUser.id, avatarUrl ?? null);
    if (!updated) {
      return NextResponse.json({ error: 'USER_NOT_FOUND' }, { status: 404 });
    }

    return NextResponse.json({ user: toPublicUser(updated) });
  } catch {
    return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 400 });
  }
}
