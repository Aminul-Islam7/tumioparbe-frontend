import { NextResponse } from 'next/server';
import { and, desc, eq, gt, inArray } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { db } from '@/db';
import {
  accounts,
  batches,
  courses,
  enrollments,
  sessions,
  students,
  systemSettings,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { revokeAllUserSessions } from '@/lib/auth/session';
import { bdPhoneSchema, districtSchema } from '@/lib/validators/auth';
import { studentSchema } from '@/lib/validators/academy';
import { sendSms } from '@/lib/sms/greenweb';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

const patchDetailSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: bdPhoneSchema.optional(),
  district: districtSchema.optional(),
  contactEmail: z.string().trim().email().optional().or(z.literal('')).nullable(),
  facebookProfile: z.string().trim().max(250).optional().or(z.literal('')).nullable(),
  role: z.enum(['user', 'teacher', 'admin']).optional(),
  maxDevices: z.coerce.number().int().min(1).max(20).nullable().optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).max(72).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      phoneVerified: users.phoneVerified,
      contactEmail: users.contactEmail,
      district: users.district,
      facebookProfile: users.facebookProfile,
      role: users.role,
      accountType: users.accountType,
      maxDevices: users.maxDevices,
      preferredLang: users.preferredLang,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!user) return apiError('User not found.', 404);

  const [userStudents, activeSessions, assignments] = await Promise.all([
    db.select().from(students).where(eq(students.parentId, id)).orderBy(desc(students.createdAt)),
    db
      .select({
        id: sessions.id,
        deviceLabel: sessions.deviceLabel,
        ipAddress: sessions.ipAddress,
        createdAt: sessions.createdAt,
        updatedAt: sessions.updatedAt,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, id), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.updatedAt)),
    db
      .select({
        id: teacherAssignments.id,
        courseId: teacherAssignments.courseId,
        batchId: teacherAssignments.batchId,
        courseName: courses.name,
        batchName: batches.name,
      })
      .from(teacherAssignments)
      .innerJoin(courses, eq(teacherAssignments.courseId, courses.id))
      .leftJoin(batches, eq(teacherAssignments.batchId, batches.id))
      .where(eq(teacherAssignments.teacherId, id)),
  ]);

  let studentEnrollments: Array<{
    studentId: string;
    courseName: string;
    batchName: string;
    isActive: boolean;
    accessEndsAt: Date;
  }> = [];

  if (userStudents.length > 0) {
    studentEnrollments = await db
      .select({
        studentId: enrollments.studentId,
        courseName: courses.name,
        batchName: batches.name,
        isActive: enrollments.isActive,
        accessEndsAt: enrollments.accessEndsAt,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .innerJoin(batches, eq(enrollments.batchId, batches.id))
      .where(
        inArray(
          enrollments.studentId,
          userStudents.map((s) => s.id)
        )
      );
  }

  return NextResponse.json({
    user,
    students: userStudents.map((s) => ({
      ...s,
      enrollments: studentEnrollments.filter((e) => e.studentId === s.id),
    })),
    activeSessions,
    teacherAssignments: assignments,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = patchDetailSchema.parse(body);
    const ipAddress = extractClientIp(req.headers);

    const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!existing) return apiError('User not found.', 404);

    if (id === guard.session.user.id) {
      if (data.role !== undefined && data.role !== 'admin') {
        return apiError('You cannot remove your own admin role.', 409);
      }
      if (data.isActive === false) {
        return apiError('You cannot deactivate your own account.', 409);
      }
    }

    const [sys] = await db.select().from(systemSettings).limit(1);
    const supportPhone = sys?.supportPhoneRaw || '01841257770';
    const supportWhatsapp = sys?.supportWhatsapp || '+880 1841-257770';

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.district !== undefined) updateValues.district = data.district;
    if (data.contactEmail !== undefined) updateValues.contactEmail = data.contactEmail || null;
    if (data.facebookProfile !== undefined) updateValues.facebookProfile = data.facebookProfile || null;
    if (data.role !== undefined) updateValues.role = data.role;
    if (data.maxDevices !== undefined) updateValues.maxDevices = data.maxDevices;
    if (data.isActive !== undefined) updateValues.isActive = data.isActive;

    const phoneChanged = data.phone !== undefined && data.phone !== existing.phone;
    if (phoneChanged) {
      const [taken] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, data.phone!))
        .limit(1);
      if (taken && taken.id !== id) {
        return apiError('That phone number is already in use by another account.', 409);
      }
      updateValues.phone = data.phone;
    }

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        phone: users.phone,
        contactEmail: users.contactEmail,
        district: users.district,
        facebookProfile: users.facebookProfile,
        role: users.role,
        maxDevices: users.maxDevices,
        isActive: users.isActive,
      });

    if (phoneChanged) {
      void sendSms({
        to: existing.phone,
        templateKey: 'phone_changed_old',
        variables: { support_phone: supportPhone },
        sentByUserId: guard.session.user.id,
      });
      void sendSms({
        to: data.phone!,
        templateKey: 'phone_changed_new',
        variables: { support_whatsapp: supportWhatsapp },
        sentByUserId: guard.session.user.id,
      });
      if (updated.contactEmail) {
        void sendTransactionalEmail({
          to: updated.contactEmail,
          emailType: 'phone_changed',
          heading: 'Account Phone Number Updated',
          bodyHtml: `<p>Your Tumio Parbe account phone number has been updated to <strong>${data.phone}</strong> by an administrator.</p><p>If this wasn't you, contact support immediately at ${supportWhatsapp}.</p>`,
        });
      }
    }

    if (data.newPassword) {
      const passwordHash = await hashPassword(data.newPassword);
      await db
        .update(accounts)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(and(eq(accounts.userId, id), eq(accounts.providerId, 'credential')));
      await revokeAllUserSessions(id);

      void sendSms({
        to: updated.phone,
        templateKey: 'password_changed',
        variables: { password: data.newPassword, support_phone: supportPhone },
        maskSecrets: [data.newPassword],
        sentByUserId: guard.session.user.id,
      });
      if (updated.contactEmail) {
        void sendTransactionalEmail({
          to: updated.contactEmail,
          emailType: 'password_changed',
          heading: 'Your Password Was Changed',
          bodyHtml: `<p>Your Tumio Parbe account password was changed by an administrator.</p><p>If this wasn't you, contact support immediately at ${supportWhatsapp}.</p>`,
        });
      }
    }

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: data.newPassword
        ? 'admin.user_password_changed'
        : phoneChanged
          ? 'admin.user_phone_changed'
          : 'admin.user_updated',
      severity: 'critical',
      entityType: 'user',
      entityId: id,
      metadata: {
        ...Object.fromEntries(Object.entries(updateValues).filter(([k]) => k !== 'updatedAt')),
        passwordChanged: Boolean(data.newPassword),
        oldPhone: phoneChanged ? existing.phone : undefined,
      },
      ipAddress,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update user details.');
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = studentSchema.parse(body);

    const [parent] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!parent) return apiError('User not found.', 404);

    const [created] = await db
      .insert(students)
      .values({
        parentId: id,
        isSelf: false,
        name: data.name,
        dateOfBirth: data.dateOfBirth || null,
        school: data.school || null,
        currentClass: data.currentClass || null,
        fatherName: data.fatherName || null,
        motherName: data.motherName || null,
        avatarColor: data.avatarColor || 'lavender',
      })
      .returning();

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'admin.student_added',
      severity: 'standard',
      entityType: 'student',
      entityId: created.id,
      metadata: { parentId: id, name: data.name },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({ student: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not add child.');
  }
}
