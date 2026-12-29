import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  enrollments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
} from '@/db/schema';
import { requireTeacher } from '@/lib/auth/rbac';
import { apiError } from '@/lib/api/errors';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const [resource] = await db.select().from(resources).where(eq(resources.id, id)).limit(1);
  if (!resource) return apiError('Resource not found.', 404);

  const grants = await db
    .select()
    .from(resourceGrants)
    .where(and(eq(resourceGrants.resourceId, id), eq(resourceGrants.isRevoked, false)));

  const studentIds = new Set<string>();
  const batchIds = grants.filter((g) => g.targetType === 'batch' && g.batchId).map((g) => g.batchId!);
  const hasCourseGrant = grants.some((g) => g.targetType === 'course');

  if (hasCourseGrant) {
    const enrolled = await db
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(and(eq(enrollments.courseId, resource.courseId), eq(enrollments.isActive, true)));
    enrolled.forEach((e) => studentIds.add(e.studentId));
  } else if (batchIds.length > 0) {
    const enrolled = await db
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(and(inArray(enrollments.batchId, batchIds), eq(enrollments.isActive, true)));
    enrolled.forEach((e) => studentIds.add(e.studentId));
  }

  if (studentIds.size === 0) {
    return NextResponse.json({ synced: 0 });
  }

  const inserted = await db
    .insert(resourceStudentSnapshots)
    .values(
      Array.from(studentIds).map((studentId) => ({
        resourceId: id,
        studentId,
        grantedAt: new Date(),
      }))
    )
    .onConflictDoNothing()
    .returning({ id: resourceStudentSnapshots.id });

  return NextResponse.json({ synced: inserted.length });
}
