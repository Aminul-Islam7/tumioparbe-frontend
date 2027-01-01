import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  batches,
  enrollments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
  students,
} from '@/db/schema';
import { requireTeacher } from '@/lib/auth/rbac';
import { apiError } from '@/lib/api/errors';

async function getMissingNewcomers(resourceId: string) {
  const [resource] = await db
    .select()
    .from(resources)
    .where(eq(resources.id, resourceId))
    .limit(1);
  if (!resource) return { resource: null, newcomers: [] as Array<{ id: string; name: string; batchName: string }> };

  // Dynamic resources automatically cover all current & future students
  if (resource.enrollmentScopeMode === 'dynamic_all') {
    return { resource, newcomers: [] };
  }

  const grants = await db
    .select()
    .from(resourceGrants)
    .where(and(eq(resourceGrants.resourceId, resourceId), eq(resourceGrants.isRevoked, false)));

  const hasCourseGrant = grants.some((g) => g.targetType === 'course');
  const batchIds = grants.filter((g) => g.targetType === 'batch' && g.batchId).map((g) => g.batchId!);

  if (!hasCourseGrant && batchIds.length === 0) {
    return { resource, newcomers: [] };
  }

  const enrolledRows = await db
    .select({
      studentId: enrollments.studentId,
      studentName: students.name,
      batchName: batches.name,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(
      hasCourseGrant
        ? and(eq(enrollments.courseId, resource.courseId), eq(enrollments.isActive, true))
        : and(inArray(enrollments.batchId, batchIds), eq(enrollments.isActive, true))
    );

  const existingSnapshots = await db
    .select({ studentId: resourceStudentSnapshots.studentId })
    .from(resourceStudentSnapshots)
    .where(
      and(
        eq(resourceStudentSnapshots.resourceId, resourceId),
        eq(resourceStudentSnapshots.isRevoked, false)
      )
    );
  const existingSet = new Set(existingSnapshots.map((s) => s.studentId));

  const seen = new Set<string>();
  const newcomers: Array<{ id: string; name: string; batchName: string }> = [];
  for (const row of enrolledRows) {
    if (!existingSet.has(row.studentId) && !seen.has(row.studentId)) {
      seen.add(row.studentId);
      newcomers.push({ id: row.studentId, name: row.studentName, batchName: row.batchName });
    }
  }

  return { resource, newcomers };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { resource, newcomers } = await getMissingNewcomers(id);
  if (!resource) return apiError('Resource not found.', 404);

  return NextResponse.json({
    newcomers,
    hasMissingAccess: newcomers.length > 0,
  });
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { resource, newcomers } = await getMissingNewcomers(id);
  if (!resource) return apiError('Resource not found.', 404);

  if (newcomers.length === 0) {
    return NextResponse.json({ synced: 0, syncedCount: 0 });
  }

  const inserted = await db
    .insert(resourceStudentSnapshots)
    .values(
      newcomers.map((n) => ({
        resourceId: id,
        studentId: n.id,
        grantedAt: new Date(),
      }))
    )
    .onConflictDoNothing()
    .returning({ id: resourceStudentSnapshots.id });

  return NextResponse.json({ synced: inserted.length, syncedCount: inserted.length });
}
