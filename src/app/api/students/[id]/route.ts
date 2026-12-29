import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { students } from '@/db/schema';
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

  const { id } = await context.params;
  const whereClause =
    guard.session.user.role === 'admin'
      ? eq(students.id, id)
      : and(eq(students.id, id), eq(students.parentId, guard.session.user.id));

  const deleted = await db.delete(students).where(whereClause).returning({ id: students.id });
  if (deleted.length === 0) return apiError('Student not found.', 404);
  return NextResponse.json({ success: true });
}
