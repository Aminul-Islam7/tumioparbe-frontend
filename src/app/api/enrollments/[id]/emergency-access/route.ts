import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { accessGrants, enrollments, students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError } from '@/lib/api/errors';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  const [row] = await db
    .select({
      enrollment: enrollments,
      student: students,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .where(eq(enrollments.id, id))
    .limit(1);

  if (!row) return apiError('Enrollment not found.', 404);
  if (
    guard.session.user.role !== 'admin' &&
    row.student.parentId !== guard.session.user.id
  ) {
    return apiError('You do not have permission to access this enrollment.', 403);
  }

  const access = getEnrollmentAccessState(row.enrollment);
  if (access.hasAccess) {
    return apiError('Classroom access is already active.', 400);
  }
  if (!access.canUseEmergency) {
    return apiError('Emergency 24-hour access is currently unavailable for this enrollment.', 400);
  }

  const now = new Date();
  const emergencyEndsAt = new Date(now.getTime() + TWENTY_FOUR_HOURS_MS);

  // Atomic conditional update to prevent concurrent double-activation
  const updated = await db
    .update(enrollments)
    .set({
      emergencyUsedForCycle: true,
      emergencyEndsAt,
      pendingDeductionDays: (row.enrollment.pendingDeductionDays || 0) + 1,
      updatedAt: now,
    })
    .where(
      and(
        eq(enrollments.id, row.enrollment.id),
        eq(enrollments.emergencyUsedForCycle, false)
      )
    )
    .returning({ id: enrollments.id });

  if (updated.length === 0) {
    return apiError('Emergency 24-hour access has already been activated.', 409);
  }

  await db.insert(accessGrants).values({
    targetType: 'enrollment',
    enrollmentId: row.enrollment.id,
    grantType: 'emergency_1day',
    nominalDays: 1,
    deductedDays: 0,
    netDaysAdded: 1,
    deductOnNextRenewal: true,
    previousEndsAt: row.enrollment.accessEndsAt,
    newEndsAt: emergencyEndsAt,
    grantedByUserId: guard.session.user.id,
    note: '24-hour emergency classroom access activated by user',
  });

  if (guard.session.user.contactEmail) {
    void sendTransactionalEmail({
      to: guard.session.user.contactEmail,
      emailType: 'emergency_access_used',
      heading: '24-Hour Emergency Classroom Access Activated',
      bodyHtml: `<p>Temporary 24-hour classroom access has been activated for <strong>${row.student.name}</strong> until <strong>${emergencyEndsAt.toLocaleString()}</strong>.</p><p>This 1 day will be adjusted automatically on your next tuition renewal.</p>`,
    });
  }

  await logActivity({
    actorUserId: guard.session.user.id,
    actionType: 'enrollment.emergency_access_activated',
    severity: 'standard',
    entityType: 'enrollment',
    entityId: row.enrollment.id,
    metadata: { emergencyEndsAt: emergencyEndsAt.toISOString() },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({
    success: true,
    emergencyEndsAt: emergencyEndsAt.toISOString(),
  });
}
