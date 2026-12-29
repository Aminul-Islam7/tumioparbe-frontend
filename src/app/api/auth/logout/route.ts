import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentSession } from '@/lib/auth/session';
import { extractClientIp, logActivity } from '@/lib/activity';

export async function POST(req: Request) {
  const session = await getCurrentSession();
  await clearSessionCookie();

  if (session) {
    await logActivity({
      actorUserId: session.user.id,
      actionType: 'user.logout',
      severity: 'standard',
      entityType: 'user',
      entityId: session.user.id,
      ipAddress: extractClientIp(req.headers),
    });
  }

  return NextResponse.json({ success: true });
}
