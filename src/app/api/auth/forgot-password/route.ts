import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { db } from '@/db';
import { accounts, otpCodes, users } from '@/db/schema';
import { forgotPasswordResetSchema } from '@/lib/validators/auth';
import { revokeAllUserSessions } from '@/lib/auth/session';
import { sendSms } from '@/lib/sms/greenweb';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, otpCode, newPassword } = forgotPasswordResetSchema.parse(body);

    const [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    if (!user) {
      return apiError('No account found with this phone number.', 404);
    }

    const now = new Date();
    const [otp] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phone, phone),
          eq(otpCodes.purpose, 'password_reset'),
          isNull(otpCodes.verifiedAt),
          gt(otpCodes.expiresAt, now)
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!otp || otp.attempts >= 5) {
      return apiError('Invalid or expired OTP. Please request a new code.', 400);
    }

    const codeHash = crypto.createHash('sha256').update(otpCode).digest('hex');
    if (codeHash !== otp.codeHash) {
      await db
        .update(otpCodes)
        .set({ attempts: otp.attempts + 1 })
        .where(eq(otpCodes.id, otp.id));
      return apiError('Incorrect OTP code.', 400);
    }

    await db.update(otpCodes).set({ verifiedAt: now }).where(eq(otpCodes.id, otp.id));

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
      actionType: 'user.password_reset_otp',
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
