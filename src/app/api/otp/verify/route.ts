import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { otpCodes } from '@/db/schema';
import { otpVerifySchema } from '@/lib/validators/auth';
import { timingSafeEqualHex } from '@/lib/security';
import { apiError, handleRouteError } from '@/lib/api/errors';

const MAX_ATTEMPTS = 5;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, purpose, code } = otpVerifySchema.parse(body);

    const now = new Date();
    const [latest] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phone, phone),
          eq(otpCodes.purpose, purpose),
          isNull(otpCodes.verifiedAt),
          gt(otpCodes.expiresAt, now)
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!latest) {
      return apiError('OTP has expired or was not found. Please request a new code.', 400);
    }

    if (latest.attempts >= MAX_ATTEMPTS) {
      return apiError('Too many failed attempts. Please request a new OTP.', 429);
    }

    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    if (!timingSafeEqualHex(codeHash, latest.codeHash)) {
      await db
        .update(otpCodes)
        .set({ attempts: latest.attempts + 1 })
        .where(eq(otpCodes.id, latest.id));
      return apiError('Incorrect verification code. Please try again.', 400);
    }

    return NextResponse.json({ valid: true });
  } catch (err) {
    return handleRouteError(err, 'Could not verify code.');
  }
}
