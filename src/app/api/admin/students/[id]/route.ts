import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batches, courses, enrollments, students, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { studentSchema } from '@/lib/validators/academy';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const [row] = await db
    .select({
      student: students,
      parent: {
        id: users.id,
        name: users.name,
        phone: users.phone,
        contactEmail: users.contactEmail,
        district: users.district,
        facebookProfile: users.facebookProfile,
      },
    })
    .from(students)
    .innerJoin(users, eq(students.parentId, users.id))
    .where(eq(students.id, id))
    .limit(1);

  if (!row) return apiError('Student not found.', 404);

  const studentEnrollments = await db
    .select({
      id: enrollments.id,
      courseId: enrollments.courseId,
      batchId: enrollments.batchId,
      courseName: courses.name,
      courseTuitionFee: courses.tuitionFee,
      batchName: batches.name,
      batchTiming: batches.timingDisplay,
      batchTuitionFeeOverride: batches.tuitionFeeOverride,
      tuitionFeeOverride: enrollments.tuitionFeeOverride,
      accessEndsAt: enrollments.accessEndsAt,
      isActive: enrollments.isActive,
      enrolledAt: enrollments.enrolledAt,
    })
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(eq(enrollments.studentId, id))
    .orderBy(desc(enrollments.enrolledAt));

  return NextResponse.json({
    student: row.student,
    parent: row.parent,
    enrollments: studentEnrollments,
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
    const data = studentSchema.partial().parse(body);

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.dateOfBirth !== undefined) updateValues.dateOfBirth = data.dateOfBirth || null;
    if (data.school !== undefined) updateValues.school = data.school || null;
    if (data.currentClass !== undefined) updateValues.currentClass = data.currentClass || null;
    if (data.fatherName !== undefined) updateValues.fatherName = data.fatherName || null;
    if (data.motherName !== undefined) updateValues.motherName = data.motherName || null;

    const [updated] = await db
      .update(students)
      .set(updateValues)
      .where(eq(students.id, id))
      .returning();

    if (!updated) return apiError('Student not found.', 404);

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'admin.student_updated',
      severity: 'standard',
      entityType: 'student',
      entityId: id,
      metadata: Object.fromEntries(Object.entries(updateValues).filter(([k]) => k !== 'updatedAt')),
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({ student: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update student.');
  }
}
