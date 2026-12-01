// src/app/api/cloud-save/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/requestAuth';
import { readUserCloudSave, writeUserCloudSave } from '@/lib/server/authStore';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const bundle = readUserCloudSave(user.id);
  return NextResponse.json(bundle);
}

export async function PUT(req: NextRequest) {
  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as { state?: unknown; slot?: number };
    if (!body || !body.state || typeof body.state !== 'object') {
      return NextResponse.json({ error: 'INVALID_SAVE_PAYLOAD' }, { status: 400 });
    }
    const bundle = writeUserCloudSave(user.id, body.state, body.slot);
    return NextResponse.json({ ok: true, updatedAt: bundle.updatedAt });
  } catch {
    return NextResponse.json({ error: 'CLOUD_SAVE_FAILED' }, { status: 500 });
  }
}
