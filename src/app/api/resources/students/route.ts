import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batches, enrollments, students, teacherAssignments } from '@/db/schema';
import { requireTeacher } from '@/lib/auth/rbac';
import { apiError } from '@/lib/api/errors';

export async function GET(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const courseId = url.searchParams.get('courseId');
  if (!courseId) return apiError('courseId is required.', 400);

  if (guard.session.user.role !== 'admin') {
    const assigned = await db
      .select({ id: teacherAssignments.id })
      .from(teacherAssignments)
      .where(
        and(
          eq(teacherAssignments.teacherId, guard.session.user.id),
          eq(teacherAssignments.courseId, courseId)
        )
      )
      .limit(1);
    if (assigned.length === 0) {
      return apiError('You are not assigned to this course.', 403);
    }
  }

  const rows = await db
    .select({
      id: students.id,
      name: students.name,
      batchName: batches.name,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(and(eq(enrollments.courseId, courseId), eq(enrollments.isActive, true)));

  // Deduplicate by studentId (keep first batch name for context)
  const map = new Map<string, { id: string; name: string; batchName: string }>();
  for (const r of rows) {
    if (!map.has(r.id)) {
      map.set(r.id, r);
    }
  }

  const list = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ students: list });
}
