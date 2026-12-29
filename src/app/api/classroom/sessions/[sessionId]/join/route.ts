import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { attendanceRecords, classSessions, enrollments, students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';
import { apiError, handleRouteError } from '@/lib/api/errors';

const joinSchema = z.object({
  enrollmentId: z.string().uuid().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const { sessionId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const { enrollmentId } = joinSchema.parse(body);

    const [session] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.id, sessionId))
      .limit(1);

    if (!session) return apiError('Class session not found.', 404);
    if (session.status !== 'starting' && session.status !== 'live') {
      return apiError('This class is not currently open to join.', 400);
    }
    if (!session.meetUrl) {
      return apiError('Meeting link is being prepared. Please try again in a few seconds.', 503);
    }

    // Teacher or Admin joins directly without recording student attendance
    if (guard.session.user.role === 'teacher' || guard.session.user.role === 'admin') {
      return NextResponse.json({
        meetUrl: session.meetUrl,
        attendanceRecorded: false,
      });
    }

    if (!enrollmentId) {
      return apiError('Enrollment ID is required to join class.', 400);
    }

    const [row] = await db
      .select({ enrollment: enrollments, student: students })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .where(eq(enrollments.id, enrollmentId))
      .limit(1);

    if (!row || row.student.parentId !== guard.session.user.id) {
      return apiError('Enrollment not found.', 404);
    }

    const access = getEnrollmentAccessState(row.enrollment);
    if (!access.hasAccess) {
      return apiError('Your classroom access has expired. Please renew tuition to join.', 403);
    }

    // Record automated attendance (first click timestamp preserved)
    const now = new Date();
    const effectiveStart = session.rescheduledStartAt ?? session.scheduledStartAt;
    const isLate = now.getTime() > effectiveStart.getTime() + 15 * 60 * 1000;

    const [existing] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.sessionId, session.id),
          eq(attendanceRecords.studentId, row.student.id)
        )
      )
      .limit(1);

    if (!existing) {
      await db.insert(attendanceRecords).values({
        sessionId: session.id,
        enrollmentId: row.enrollment.id,
        studentId: row.student.id,
        status: isLate ? 'late' : 'present',
        firstJoinedAt: now,
        source: 'auto',
      });
    }

    return NextResponse.json({
      meetUrl: session.meetUrl,
      attendanceRecorded: true,
      firstJoinedAt: existing?.firstJoinedAt ?? now.toISOString(),
    });
  } catch (err) {
    return handleRouteError(err, 'Could not join class.');
  }
}
