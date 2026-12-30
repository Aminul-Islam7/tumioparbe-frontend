import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { db } from '@/db';
import {
  accounts,
  passwordResetTokens,
  students,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { syntheticEmailForPhone } from '@/lib/auth/auth';
import { adminCreateUserSchema } from '@/lib/validators/auth';
import { sendSms } from '@/lib/sms/greenweb';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

const patchUserSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_user'),
    userId: z.string(),
    role: z.enum(['user', 'teacher', 'admin']).optional(),
    maxDevices: z.coerce.number().int().min(1).max(20).nullable().optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('generate_reset_link'),
    userId: z.string(),
    sendSms: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('assign_teacher'),
    teacherId: z.string(),
    courseId: z.string().uuid(),
    batchId: z.string().uuid().nullable().optional(),
  }),
  z.object({
    action: z.literal('remove_teacher_assignment'),
    assignmentId: z.string().uuid(),
  }),
]);

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const [userRows, allStudents, assignments] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        contactEmail: users.contactEmail,
        district: users.district,
        facebookProfile: users.facebookProfile,
        role: users.role,
        accountType: users.accountType,
        maxDevices: users.maxDevices,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(500),
    db.select({ parentId: students.parentId, isSelf: students.isSelf }).from(students),
    db.select().from(teacherAssignments),
  ]);

  const childCountMap = new Map<string, number>();
  for (const s of allStudents) {
    if (!s.isSelf) {
      childCountMap.set(s.parentId, (childCountMap.get(s.parentId) || 0) + 1);
    }
  }

  return NextResponse.json({
    users: userRows.map((u) => ({
      ...u,
      childrenCount: childCountMap.get(u.id) || 0,
    })),
    teacherAssignments: assignments,
  });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = adminCreateUserSchema.parse(body);

    const [adminAcc] = await db
      .select({ password: accounts.password })
      .from(accounts)
      .where(
        and(eq(accounts.userId, guard.session.user.id), eq(accounts.providerId, 'credential'))
      )
      .limit(1);

    if (!adminAcc?.password) {
      return apiError('Could not verify admin password.', 400);
    }
    const adminValid = await verifyPassword({
      password: data.adminPassword,
      hash: adminAcc.password,
    });
    if (!adminValid) {
      return apiError('Your admin password is incorrect.', 403);
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);
    if (existing) {
      return apiError('An account with this phone number already exists.', 409);
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(data.password);
    const maxDevices =
      data.role === 'user' ? (data.maxDevices ?? 2) : null;

    await db.insert(users).values({
      id: userId,
      name: data.name,
      email: syntheticEmailForPhone(data.phone),
      emailVerified: false,
      phone: data.phone,
      phoneVerified: true,
      contactEmail: data.contactEmail || null,
      district: data.district,
      facebookProfile: data.facebookProfile || null,
      role: data.role,
      accountType: data.accountType,
      maxDevices,
      preferredLang: 'en',
      isActive: true,
    });

    await db.insert(accounts).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: passwordHash,
    });

    if (data.accountType === 'self' && data.role === 'user') {
      await db.insert(students).values({
        parentId: userId,
        isSelf: true,
        name: data.name,
        avatarColor: 'sky',
      });
    }

    void sendSms({
      to: data.phone,
      templateKey: 'account_created',
      variables: {
        name: data.name,
        phone: data.phone,
        password: data.password,
      },
      maskSecrets: [data.password],
      sentByUserId: guard.session.user.id,
    });

    if (data.contactEmail) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tumioparbe.com';
      void sendTransactionalEmail({
        to: data.contactEmail,
        emailType: 'account_created',
        heading: `Welcome to Tumio Parbe, ${data.name}!`,
        bodyHtml: `<p>An account has been created for you with phone number <strong>${data.phone}</strong>.</p><p>Please log in using the password sent to your phone via SMS.</p>`,
        ctaLabel: 'Open Dashboard',
        ctaUrl: `${appUrl}/dashboard`,
      });
    }

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'admin.user_created',
      severity: 'critical',
      entityType: 'user',
      entityId: userId,
      metadata: { phone: data.phone, role: data.role, district: data.district },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json(
      {
        user: {
          id: userId,
          name: data.name,
          phone: data.phone,
          role: data.role,
          district: data.district,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleRouteError(err, 'Could not create user.');
  }
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = patchUserSchema.parse(body);
    const ipAddress = extractClientIp(req.headers);

    if (parsed.action === 'update_user') {
      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.role !== undefined) update.role = parsed.role;
      if (parsed.maxDevices !== undefined) update.maxDevices = parsed.maxDevices;
      if (parsed.isActive !== undefined) update.isActive = parsed.isActive;

      const [updated] = await db
        .update(users)
        .set(update)
        .where(eq(users.id, parsed.userId))
        .returning({
          id: users.id,
          role: users.role,
          maxDevices: users.maxDevices,
          isActive: users.isActive,
        });

      if (!updated) return apiError('User not found.', 404);

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.user_updated',
        severity: 'critical',
        entityType: 'user',
        entityId: parsed.userId,
        metadata: update,
        ipAddress,
      });

      return NextResponse.json({ user: updated });
    }

    if (parsed.action === 'generate_reset_link') {
      const [targetUser] = await db
        .select({ id: users.id, phone: users.phone })
        .from(users)
        .where(eq(users.id, parsed.userId))
        .limit(1);
      if (!targetUser) return apiError('User not found.', 404);

      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await db.insert(passwordResetTokens).values({
        userId: parsed.userId,
        tokenHash,
        createdByAdminId: guard.session.user.id,
        expiresAt,
      });

      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
      const resetUrl = `${origin}/reset-password?token=${rawToken}`;

      if (parsed.sendSms) {
        void sendSms({
          to: targetUser.phone,
          templateKey: 'admin_reset_link',
          variables: { reset_url: resetUrl },
          sentByUserId: guard.session.user.id,
        });
      }

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.password_reset_link_generated',
        severity: 'critical',
        entityType: 'user',
        entityId: parsed.userId,
        metadata: { smsSent: Boolean(parsed.sendSms) },
        ipAddress,
      });

      return NextResponse.json({ resetUrl, expiresAt: expiresAt.toISOString() });
    }

    if (parsed.action === 'remove_teacher_assignment') {
      await db
        .delete(teacherAssignments)
        .where(eq(teacherAssignments.id, parsed.assignmentId));
      return NextResponse.json({ success: true });
    }

    await db
      .insert(teacherAssignments)
      .values({
        teacherId: parsed.teacherId,
        courseId: parsed.courseId,
        batchId: parsed.batchId || null,
      })
      .onConflictDoNothing();

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not update user.');
  }
}
