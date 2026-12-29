import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { sessions } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { revokeAllUserSessions } from '@/lib/auth/session';
import { handleRouteError } from '@/lib/api/errors';

const revokeSchema = z.object({
  sessionId: z.string().optional(),
  revokeAllOthers: z.boolean().optional(),
});

export async function POST(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { sessionId, revokeAllOthers } = revokeSchema.parse(body);

    if (revokeAllOthers) {
      await revokeAllUserSessions(guard.session.user.id, guard.session.sessionId);
      return NextResponse.json({ success: true });
    }

    if (sessionId) {
      await db
        .delete(sessions)
        .where(
          and(eq(sessions.id, sessionId), eq(sessions.userId, guard.session.user.id))
        );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false }, { status: 400 });
  } catch (err) {
    return handleRouteError(err, 'Could not revoke session.');
  }
}
