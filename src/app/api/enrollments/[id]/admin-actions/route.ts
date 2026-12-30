import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { accessGrants, batches, courses, enrollments, students, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { getCurrentDhakaYear } from '@/lib/payments/pricing';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

const DAY_MS = 24 * 60 * 60 * 1000;

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('extend'),
    days: z.coerce.number().int().min(1).max(365),
    deductOnNextRenewal: z.boolean().default(false),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('waive_annual_fee'),
    year: z.coerce.number().int().optional(),
  }),
  z.object({
    action: z.literal('transfer_batch'),
    targetBatchId: z.string().uuid(),
    preserveOriginalTuitionFee: z.boolean().default(true),
  }),
  z.object({
    action: z.literal('update_fee'),
    tuitionFeeOverride: z.coerce.number().min(0).max(100000).nullable(),
  }),
  z.object({
    action: z.literal('set_active'),
    isActive: z.boolean(),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = actionSchema.parse(body);

    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.id, id))
      .limit(1);

    if (!enrollment) return apiError('Enrollment not found.', 404);

    const now = new Date();
    const ipAddress = extractClientIp(req.headers);

    if (parsed.action === 'extend') {
      const base = enrollment.accessEndsAt > now ? enrollment.accessEndsAt : now;
      const newEndsAt = new Date(base.getTime() + parsed.days * DAY_MS);
      const nextPending = parsed.deductOnNextRenewal
        ? (enrollment.pendingDeductionDays || 0) + parsed.days
        : enrollment.pendingDeductionDays;

      await db
        .update(enrollments)
        .set({
          accessEndsAt: newEndsAt,
          pendingDeductionDays: nextPending,
          updatedAt: now,
        })
        .where(eq(enrollments.id, enrollment.id));

      await db.insert(accessGrants).values({
        targetType: 'enrollment',
        enrollmentId: enrollment.id,
        grantType: 'admin_extension',
        nominalDays: parsed.days,
        deductedDays: 0,
        netDaysAdded: parsed.days,
        deductOnNextRenewal: parsed.deductOnNextRenewal,
        previousEndsAt: enrollment.accessEndsAt,
        newEndsAt,
        grantedByUserId: guard.session.user.id,
        note: parsed.note || 'Extended by admin',
      });

      const [studentRow] = await db
        .select({ name: students.name, parentId: students.parentId })
        .from(students)
        .where(eq(students.id, enrollment.studentId))
        .limit(1);
      if (studentRow) {
        const [parentRow] = await db
          .select({ contactEmail: users.contactEmail })
          .from(users)
          .where(eq(users.id, studentRow.parentId))
          .limit(1);
        if (parentRow?.contactEmail) {
          void sendTransactionalEmail({
            to: parentRow.contactEmail,
            emailType: 'access_extended',
            heading: `Classroom Access Extended (+${parsed.days} days)`,
            bodyHtml: `<p>Classroom access for <strong>${studentRow.name}</strong> has been extended by <strong>${parsed.days} day(s)</strong> until <strong>${newEndsAt.toLocaleDateString()}</strong>.</p>`,
          });
        }
      }

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.enrollment_extended',
        severity: 'critical',
        entityType: 'enrollment',
        entityId: enrollment.id,
        metadata: { days: parsed.days, deductOnNextRenewal: parsed.deductOnNextRenewal },
        ipAddress,
      });

      return NextResponse.json({ success: true, newEndsAt: newEndsAt.toISOString() });
    }

    if (parsed.action === 'waive_annual_fee') {
      const year = parsed.year || getCurrentDhakaYear();
      await db
        .update(enrollments)
        .set({ annualFeeWaivedYear: year, updatedAt: now })
        .where(eq(enrollments.id, enrollment.id));

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.annual_fee_waived',
        severity: 'critical',
        entityType: 'enrollment',
        entityId: enrollment.id,
        metadata: { year },
        ipAddress,
      });

      return NextResponse.json({ success: true, waivedYear: year });
    }

    if (parsed.action === 'update_fee') {
      const feeVal =
        parsed.tuitionFeeOverride !== null ? parsed.tuitionFeeOverride.toFixed(2) : null;
      await db
        .update(enrollments)
        .set({ tuitionFeeOverride: feeVal, updatedAt: now })
        .where(eq(enrollments.id, enrollment.id));

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.enrollment_fee_updated',
        severity: 'critical',
        entityType: 'enrollment',
        entityId: enrollment.id,
        metadata: { tuitionFeeOverride: feeVal },
        ipAddress,
      });

      return NextResponse.json({ success: true, tuitionFeeOverride: feeVal });
    }

    if (parsed.action === 'set_active') {
      await db
        .update(enrollments)
        .set({ isActive: parsed.isActive, updatedAt: now })
        .where(eq(enrollments.id, enrollment.id));

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: parsed.isActive ? 'admin.enrollment_reactivated' : 'admin.enrollment_deactivated',
        severity: 'critical',
        entityType: 'enrollment',
        entityId: enrollment.id,
        ipAddress,
      });

      return NextResponse.json({ success: true, isActive: parsed.isActive });
    }

    // transfer_batch
    const [targetBatch] = await db
      .select()
      .from(batches)
      .where(eq(batches.id, parsed.targetBatchId))
      .limit(1);

    if (!targetBatch) return apiError('Target batch not found.', 404);

    let preservedFee = enrollment.tuitionFeeOverride;
    if (parsed.preserveOriginalTuitionFee && preservedFee === null) {
      const [currentBatch] = await db
        .select()
        .from(batches)
        .where(eq(batches.id, enrollment.batchId))
        .limit(1);
      const [currentCourse] = await db
        .select()
        .from(courses)
        .where(eq(courses.id, enrollment.courseId))
        .limit(1);
      preservedFee = currentBatch?.tuitionFeeOverride ?? currentCourse?.tuitionFee ?? null;
    }

    await db
      .update(enrollments)
      .set({
        batchId: targetBatch.id,
        courseId: targetBatch.courseId,
        tuitionFeeOverride: parsed.preserveOriginalTuitionFee ? preservedFee : null,
        updatedAt: now,
      })
      .where(eq(enrollments.id, enrollment.id));

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'admin.enrollment_transferred',
      severity: 'critical',
      entityType: 'enrollment',
      entityId: enrollment.id,
      metadata: {
        fromBatchId: enrollment.batchId,
        toBatchId: targetBatch.id,
        preserveOriginalTuitionFee: parsed.preserveOriginalTuitionFee,
      },
      ipAddress,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not complete enrollment action.');
  }
}
