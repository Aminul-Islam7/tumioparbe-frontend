import { NextResponse } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { enrollments, students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { studentSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = studentSchema.parse(body);

    const whereClause =
      guard.session.user.role === 'admin'
        ? eq(students.id, id)
        : and(eq(students.id, id), eq(students.parentId, guard.session.user.id));

    const [updated] = await db
      .update(students)
      .set({
        name: data.name,
        dateOfBirth: data.dateOfBirth || null,
        school: data.school || null,
        currentClass: data.currentClass || null,
        fatherName: data.fatherName || null,
        motherName: data.motherName || null,
        ...(data.avatarColor ? { avatarColor: data.avatarColor } : {}),
        updatedAt: new Date(),
      })
      .where(whereClause)
      .returning();

    if (!updated) return apiError('Student not found.', 404);
    return NextResponse.json({ student: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update student.');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const whereClause =
      guard.session.user.role === 'admin'
        ? eq(students.id, id)
        : and(eq(students.id, id), eq(students.parentId, guard.session.user.id));

    const [existing] = await db
      .select({ id: students.id, name: students.name, isSelf: students.isSelf })
      .from(students)
      .where(whereClause)
      .limit(1);

    if (!existing) return apiError('Student not found.', 404);

    if (existing.isSelf) {
      return apiError(
        'Cannot delete your own primary learner profile.',
        409
      );
    }

    const [enrollCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(enrollments)
      .where(eq(enrollments.studentId, id));

    const enrollCount = enrollCountRow?.count ?? 0;
    if (enrollCount > 0) {
      return apiError(
        `Cannot delete "${existing.name}" because they have ${enrollCount} enrollment record${enrollCount === 1 ? '' : 's'}. Contact support if you need to archive this profile.`,
        409
      );
    }

    await db.delete(students).where(whereClause);
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not delete student.');
  }
}
