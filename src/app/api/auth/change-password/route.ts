import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { db } from '@/db';
import { accounts } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { revokeAllUserSessions } from '@/lib/auth/session';
import { changePasswordSchema } from '@/lib/validators/auth';
import { sendSms } from '@/lib/sms/greenweb';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function POST(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);

    const [cred] = await db
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, guard.session.user.id),
          eq(accounts.providerId, 'credential')
        )
      )
      .limit(1);

    if (!cred?.password) {
      return apiError('Password credential not found for this account.', 400);
    }

    const valid = await verifyPassword({ hash: cred.password, password: currentPassword });
    if (!valid) {
      return apiError('Current password is incorrect.', 400);
    }

    const newHash = await hashPassword(newPassword);
    await db
      .update(accounts)
      .set({ password: newHash, updatedAt: new Date() })
      .where(eq(accounts.id, cred.id));

    // Revoke other devices for security
    await revokeAllUserSessions(guard.session.user.id, guard.session.sessionId);

    // Send password changed SMS (masked in sms_logs per Decision 5A)
    void sendSms({
      to: guard.session.user.phone,
      templateKey: 'password_changed',
      variables: {
        name: guard.session.user.name,
        phone: guard.session.user.phone,
        password: newPassword,
      },
      maskSecrets: [newPassword],
    });

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'user.password_changed',
      severity: 'critical',
      entityType: 'user',
      entityId: guard.session.user.id,
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not update password.');
  }
}
