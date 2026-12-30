import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { googleMeetTokens } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { clearGoogleMeetTokenCache } from '@/lib/meet/client';
import { logActivity } from '@/lib/activity';

export async function POST() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  await db
    .update(googleMeetTokens)
    .set({
      refreshToken: null,
      accessToken: null,
      expiresAt: null,
      status: 'disconnected',
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(googleMeetTokens.id, 1));

  clearGoogleMeetTokenCache();

  await logActivity({
    actorUserId: guard.session.user.id,
    actionType: 'google_meet_disconnected',
    severity: 'standard',
    entityType: 'google_meet',
  });

  return NextResponse.json({ disconnected: true });
}
