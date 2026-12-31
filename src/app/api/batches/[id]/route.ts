import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  batchSchedules,
  batches,
  courses,
  enrollments,
  students,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { batchSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const [batch] = await db.select().from(batches).where(eq(batches.id, id)).limit(1);
  if (!batch) return apiError('Batch not found.', 404);

  const [[course], schedules, roster, assignments, allBatchesInCourse] = await Promise.all([
    db.select().from(courses).where(eq(courses.id, batch.courseId)).limit(1),
    db.select().from(batchSchedules).where(eq(batchSchedules.batchId, id)),
    db
      .select({
        enrollmentId: enrollments.id,
        studentId: students.id,
        studentName: students.name,
        studentDob: students.dateOfBirth,
        parentId: users.id,
        parentName: users.name,
        parentPhone: users.phone,
        tuitionFeeOverride: enrollments.tuitionFeeOverride,
        accessEndsAt: enrollments.accessEndsAt,
        isActive: enrollments.isActive,
        enrolledAt: enrollments.enrolledAt,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .innerJoin(users, eq(students.parentId, users.id))
      .where(eq(enrollments.batchId, id))
      .orderBy(desc(enrollments.enrolledAt)),
    db
      .select({
        id: teacherAssignments.id,
        teacherId: teacherAssignments.teacherId,
        teacherName: users.name,
        teacherPhone: users.phone,
      })
      .from(teacherAssignments)
      .innerJoin(users, eq(teacherAssignments.teacherId, users.id))
      .where(eq(teacherAssignments.batchId, id)),
    db
      .select({ id: batches.id, name: batches.name, timingDisplay: batches.timingDisplay })
      .from(batches)
      .where(eq(batches.courseId, batch.courseId)),
  ]);

  const nowYear = new Date().getFullYear();

  return NextResponse.json({
    batch,
    course,
    schedules,
    siblingBatches: allBatchesInCourse.filter((b) => b.id !== id),
    teachers: assignments,
    roster: roster.map((r) => {
      const feeSource =
        r.tuitionFeeOverride !== null
          ? 'individual'
          : batch.tuitionFeeOverride !== null
            ? 'batch'
            : 'course';
      const effectiveFee =
        r.tuitionFeeOverride ?? batch.tuitionFeeOverride ?? course?.tuitionFee ?? '0';
      return {
        ...r,
        age: r.studentDob ? nowYear - new Date(r.studentDob).getFullYear() : null,
        effectiveFee,
        feeSource,
      };
    }),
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
    const data = batchSchema.partial().parse(body);

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.timingDisplay !== undefined) updateValues.timingDisplay = data.timingDisplay;
    if (data.whatsappGroupLink !== undefined) updateValues.whatsappGroupLink = data.whatsappGroupLink || null;
    if (data.fallbackClassLink !== undefined) updateValues.fallbackClassLink = data.fallbackClassLink || null;
    if (data.tuitionFeeOverride !== undefined) {
      updateValues.tuitionFeeOverride =
        data.tuitionFeeOverride !== null ? data.tuitionFeeOverride.toFixed(2) : null;
    }
    if (data.allowanceDaysOverride !== undefined) {
      updateValues.allowanceDaysOverride = data.allowanceDaysOverride;
    }
    if (data.annualFeeEnabledOverride !== undefined) {
      updateValues.annualFeeEnabledOverride = data.annualFeeEnabledOverride;
    }
    if (data.annualFeeAmountOverride !== undefined) {
      updateValues.annualFeeAmountOverride =
        data.annualFeeAmountOverride !== null ? data.annualFeeAmountOverride.toFixed(2) : null;
    }
    if (data.isVisible !== undefined) updateValues.isVisible = data.isVisible;

    const [updated] = await db
      .update(batches)
      .set(updateValues)
      .where(eq(batches.id, id))
      .returning();

    if (!updated) return apiError('Batch not found.', 404);

    if (data.schedules !== undefined) {
      await db.delete(batchSchedules).where(eq(batchSchedules.batchId, id));
      if (data.schedules.length > 0) {
        await db.insert(batchSchedules).values(
          data.schedules.map((s) => ({
            batchId: id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: true,
          }))
        );
      }
    }

    return NextResponse.json({ batch: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update batch.');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const [existing] = await db
      .select({ id: batches.id, name: batches.name })
      .from(batches)
      .where(eq(batches.id, id))
      .limit(1);
    if (!existing) return apiError('Batch not found.', 404);

    const enrolledRows = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(eq(enrollments.batchId, id));

    if (enrolledRows.length > 0) {
      return apiError(
        `Cannot delete "${existing.name}" because ${enrolledRows.length} student enrollment${enrolledRows.length === 1 ? ' is' : 's are'} assigned to this batch. Transfer them to another batch first.`,
        409
      );
    }

    await db.delete(batches).where(eq(batches.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not delete batch.');
  }
}
