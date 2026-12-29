import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { db } from '@/db';
import { accounts, passwordResetTokens, users } from '@/db/schema';
import { resetByTokenSchema } from '@/lib/validators/auth';
import { revokeAllUserSessions } from '@/lib/auth/session';
import { sendSms } from '@/lib/sms/greenweb';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, newPassword } = resetByTokenSchema.parse(body);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = new Date();

    const [record] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (!record) {
      return apiError('This reset link is invalid or has expired.', 400);
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, record.userId))
      .limit(1);

    if (!user) {
      return apiError('Account not found.', 404);
    }

    const newHash = await hashPassword(newPassword);
    const [cred] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, 'credential')))
      .limit(1);

    if (cred) {
      await db
        .update(accounts)
        .set({ password: newHash, updatedAt: now })
        .where(eq(accounts.id, cred.id));
    } else {
      await db.insert(accounts).values({
        id: crypto.randomUUID(),
        accountId: user.id,
        providerId: 'credential',
        userId: user.id,
        password: newHash,
      });
    }

    await db
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(passwordResetTokens.id, record.id));

    await revokeAllUserSessions(user.id);

    void sendSms({
      to: user.phone,
      templateKey: 'password_changed',
      variables: {
        name: user.name,
        phone: user.phone,
        password: newPassword,
      },
      maskSecrets: [newPassword],
    });

    await logActivity({
      actorUserId: user.id,
      actionType: 'user.password_reset_admin_link',
      severity: 'critical',
      entityType: 'user',
      entityId: user.id,
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not reset password.');
  }
}
