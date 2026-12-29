import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { db } from '@/db';
import { accounts, otpCodes, students, users } from '@/db/schema';
import { registerSchema } from '@/lib/validators/auth';
import { syntheticEmailForPhone } from '@/lib/auth/auth';
import { createSessionForUser } from '@/lib/auth/session';
import { sendSms } from '@/lib/sms/greenweb';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = registerSchema.parse(body);

    // 1. Check duplicate phone
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existing) {
      return apiError('An account with this phone number already exists.', 409);
    }

    // 2. Verify OTP
    const now = new Date();
    const [otp] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phone, data.phone),
          eq(otpCodes.purpose, 'register'),
          isNull(otpCodes.verifiedAt),
          gt(otpCodes.expiresAt, now)
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!otp || otp.attempts >= 5) {
      return apiError('Invalid or expired OTP. Please request a new verification code.', 400);
    }

    const codeHash = crypto.createHash('sha256').update(data.otpCode).digest('hex');
    if (codeHash !== otp.codeHash) {
      await db
        .update(otpCodes)
        .set({ attempts: otp.attempts + 1 })
        .where(eq(otpCodes.id, otp.id));
      return apiError('Incorrect OTP code.', 400);
    }

    // Mark OTP used
    await db.update(otpCodes).set({ verifiedAt: now }).where(eq(otpCodes.id, otp.id));

    // 3. Create user + credential account
    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(data.password);

    await db.insert(users).values({
      id: userId,
      name: data.name,
      email: syntheticEmailForPhone(data.phone),
      emailVerified: false,
      phone: data.phone,
      phoneVerified: true,
      contactEmail: data.contactEmail || null,
      address: data.address || null,
      facebookProfile: data.facebookProfile || null,
      role: 'user',
      accountType: data.accountType,
      maxDevices: 2,
      preferredLang: data.preferredLang || 'bn',
      isActive: true,
    });

    await db.insert(accounts).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: passwordHash,
    });

    // 4. Create student profile (hidden self profile for self-learner, or first child if provided)
    if (data.accountType === 'self') {
      await db.insert(students).values({
        parentId: userId,
        isSelf: true,
        name: data.name,
        currentClass: data.studentGrade || null,
        avatarColor: 'sky',
      });
    } else if (data.studentName && data.studentName.trim().length > 0) {
      await db.insert(students).values({
        parentId: userId,
        isSelf: false,
        name: data.studentName.trim(),
        currentClass: data.studentGrade || null,
        avatarColor: 'bubblegum',
      });
    }

    // 5. Create session
    const ipAddress = extractClientIp(req.headers);
    const userAgent = req.headers.get('user-agent');
    await createSessionForUser({ userId, ipAddress, userAgent });

    // 6. Welcome SMS (Decision 5A: plaintext password in SMS, masked as ******** in sms_logs)
    void sendSms({
      to: data.phone,
      templateKey: 'welcome_credentials',
      variables: {
        name: data.name,
        phone: data.phone,
        password: data.password,
      },
      maskSecrets: [data.password],
    });

    // 7. Welcome Email (NEVER includes password)
    if (data.contactEmail) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tumioparbe.com';
      void sendTransactionalEmail({
        to: data.contactEmail,
        emailType: 'welcome',
        heading: `Welcome to Tumio Parbe, ${data.name}!`,
        bodyHtml: `<p>Your account has been created with phone number <strong>${data.phone}</strong>.</p><p>You can now explore courses, enroll in live batches, and access your classroom anytime.</p>`,
        ctaLabel: 'Open Dashboard',
        ctaUrl: `${appUrl}/dashboard`,
      });
    }

    await logActivity({
      actorUserId: userId,
      actionType: 'user.registered',
      severity: 'standard',
      entityType: 'user',
      entityId: userId,
      metadata: { accountType: data.accountType, phone: data.phone },
      ipAddress,
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: userId,
          name: data.name,
          phone: data.phone,
          role: 'user',
          accountType: data.accountType,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleRouteError(err, 'Could not complete registration. Please try again.');
  }
}
