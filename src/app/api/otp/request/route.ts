import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq, gt } from 'drizzle-orm';
import { db } from '@/db';
import { otpCodes, users } from '@/db/schema';
import { otpRequestSchema } from '@/lib/validators/auth';
import { sendSms } from '@/lib/sms/greenweb';
import { apiError, handleRouteError } from '@/lib/api/errors';

const OTP_TTL_MINUTES = 5;
const COOLDOWN_SECONDS = 60;

export function hashOtp(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, purpose } = otpRequestSchema.parse(body);

    // Check account existence based on purpose
    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (purpose === 'register' && existingUser) {
      return apiError('An account with this phone number already exists. Please sign in.', 409);
    }

    if (purpose === 'password_reset' && !existingUser) {
      return apiError('No account found with this phone number.', 404);
    }

    // Cooldown check (60s)
    const cooldownSince = new Date(Date.now() - COOLDOWN_SECONDS * 1000);
    const [recent] = await db
      .select({ id: otpCodes.id, createdAt: otpCodes.createdAt })
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phone, phone),
          eq(otpCodes.purpose, purpose),
          gt(otpCodes.createdAt, cooldownSince)
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (recent) {
      return apiError('Please wait a minute before requesting another OTP.', 429);
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await db.insert(otpCodes).values({
      phone,
      purpose,
      codeHash: hashOtp(code),
      expiresAt,
    });

    const smsRes = await sendSms({
      to: phone,
      templateKey: 'otp_verification',
      variables: {
        otp: code,
        minutes: OTP_TTL_MINUTES,
      },
      maskSecrets: [code],
    });

    if (!smsRes.success && smsRes.status === 'failed') {
      return apiError('Unable to send OTP right now. Please try again shortly.', 502);
    }

    return NextResponse.json({
      success: true,
      expiresInSeconds: OTP_TTL_MINUTES * 60,
      // In local dev without Greenweb token, surface hint only in non-production
      ...(process.env.NODE_ENV !== 'production' && smsRes.status === 'disabled'
        ? { devOtp: code }
        : {}),
    });
  } catch (err) {
    return handleRouteError(err, 'Could not send verification code.');
  }
}
