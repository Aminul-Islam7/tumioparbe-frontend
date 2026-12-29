import { NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { batchSchedules, batches, courses, enrollments } from '@/db/schema';
import { getTeacherAssignedBatchIds, requireTeacher } from '@/lib/auth/rbac';
import { syncBatchLiveSession } from '@/lib/meet/lifecycle';

export async function GET() {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const isAdmin = guard.session.user.role === 'admin';
  const assignedBatchIds = isAdmin
    ? null
    : await getTeacherAssignedBatchIds(guard.session.user.id);

  if (!isAdmin && (!assignedBatchIds || assignedBatchIds.length === 0)) {
    return NextResponse.json({ batches: [] });
  }

  const rows = isAdmin
    ? await db
        .select({ batch: batches, course: courses })
        .from(batches)
        .innerJoin(courses, eq(batches.courseId, courses.id))
    : await db
        .select({ batch: batches, course: courses })
        .from(batches)
        .innerJoin(courses, eq(batches.courseId, courses.id))
        .where(inArray(batches.id, assignedBatchIds!));

  const batchIds = rows.map((r) => r.batch.id);
  const [schedules, activeEnrollments] =
    batchIds.length > 0
      ? await Promise.all([
          db.select().from(batchSchedules).where(inArray(batchSchedules.batchId, batchIds)),
          db
            .select({ batchId: enrollments.batchId, id: enrollments.id })
            .from(enrollments)
            .where(inArray(enrollments.batchId, batchIds)),
        ])
      : [[], []];

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const liveSession = await syncBatchLiveSession(r.batch.id).catch(() => null);
      return {
        ...r.batch,
        courseName: r.course.name,
        courseNameBn: r.course.nameBn,
        studentCount: activeEnrollments.filter((e) => e.batchId === r.batch.id).length,
        schedules: schedules.filter((s) => s.batchId === r.batch.id && s.isActive),
        liveSession,
      };
    })
  );

  return NextResponse.json({ batches: enriched });
}
