import { NextResponse } from 'next/server';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { attendanceRecords, classSessions, enrollments, students } from '@/db/schema';
import { isTeacherAssignedToBatch, requireTeacher } from '@/lib/auth/rbac';
import { apiError, handleRouteError } from '@/lib/api/errors';

const updateAttendanceSchema = z.object({
  sessionId: z.string().uuid(),
  records: z.array(
    z.object({
      enrollmentId: z.string().uuid(),
      studentId: z.string().uuid(),
      status: z.enum(['present', 'late', 'absent', 'excused']),
      note: z.string().max(300).optional(),
    })
  ),
});

export async function GET(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const batchId = url.searchParams.get('batchId');
  if (!batchId) return apiError('batchId is required.', 400);

  const allowed = await isTeacherAssignedToBatch(
    guard.session.user.id,
    guard.session.user.role,
    batchId
  );
  if (!allowed) return apiError('Not assigned to this batch.', 403);

  const sessions = await db
    .select()
    .from(classSessions)
    .where(eq(classSessions.batchId, batchId))
    .orderBy(desc(classSessions.sessionDate), desc(classSessions.scheduledStartAt))
    .limit(20);

  // Decision 7A: Teachers see ONLY student names & attendance (NO parent phone/email/payments)
  const batchStudents = await db
    .select({
      enrollmentId: enrollments.id,
      studentId: students.id,
      studentName: students.name,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .where(and(eq(enrollments.batchId, batchId), eq(enrollments.isActive, true)));

  const records =
    sessions.length > 0
      ? await db
          .select()
          .from(attendanceRecords)
          .where(
            inArray(
              attendanceRecords.sessionId,
              sessions.map((s) => s.id)
            )
          )
      : [];

  return NextResponse.json({
    sessions,
    students: batchStudents,
    records,
  });
}

export async function POST(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { sessionId, records } = updateAttendanceSchema.parse(body);

    const [session] = await db
      .select({ id: classSessions.id, batchId: classSessions.batchId })
      .from(classSessions)
      .where(eq(classSessions.id, sessionId))
      .limit(1);

    if (!session) return apiError('Class session not found.', 404);

    const allowed = await isTeacherAssignedToBatch(
      guard.session.user.id,
      guard.session.user.role,
      session.batchId
    );
    if (!allowed) return apiError('Not assigned to this batch.', 403);

    const now = new Date();
    for (const rec of records) {
      await db
        .insert(attendanceRecords)
        .values({
          sessionId,
          enrollmentId: rec.enrollmentId,
          studentId: rec.studentId,
          status: rec.status,
          source: 'manual',
          updatedByUserId: guard.session.user.id,
          note: rec.note || null,
        })
        .onConflictDoUpdate({
          target: [attendanceRecords.sessionId, attendanceRecords.studentId],
          set: {
            status: rec.status,
            source: 'manual',
            updatedByUserId: guard.session.user.id,
            note: rec.note || null,
            updatedAt: now,
          },
        });
    }

    return NextResponse.json({ success: true, updated: records.length });
  } catch (err) {
    return handleRouteError(err, 'Could not save attendance.');
  }
}
