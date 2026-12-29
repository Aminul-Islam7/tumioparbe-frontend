import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import { batches, teacherAssignments } from '@/db/schema';
import { getCurrentSession, type ActiveSessionContext } from './session';
import { apiError } from '@/lib/api/errors';

export type GuardResult =
  | { ok: true; session: ActiveSessionContext }
  | { ok: false; response: ReturnType<typeof apiError> };

export async function requireUser(): Promise<GuardResult> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, response: apiError('Please sign in to continue.', 401) };
  }
  return { ok: true, session };
}

export async function requireTeacher(): Promise<GuardResult> {
  const res = await requireUser();
  if (!res.ok) return res;
  if (res.session.user.role !== 'teacher' && res.session.user.role !== 'admin') {
    return { ok: false, response: apiError('Teacher or admin access required.', 403) };
  }
  return res;
}

export async function requireAdmin(): Promise<GuardResult> {
  const res = await requireUser();
  if (!res.ok) return res;
  if (res.session.user.role !== 'admin') {
    return { ok: false, response: apiError('Administrator access required.', 403) };
  }
  return res;
}

export async function isTeacherAssignedToBatch(
  userId: string,
  role: 'user' | 'teacher' | 'admin',
  batchId: string
): Promise<boolean> {
  if (role === 'admin') return true;
  if (role !== 'teacher') return false;

  const [batchRow] = await db
    .select({ id: batches.id, courseId: batches.courseId })
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);

  if (!batchRow) return false;

  const [assignment] = await db
    .select({ id: teacherAssignments.id })
    .from(teacherAssignments)
    .where(
      and(
        eq(teacherAssignments.teacherId, userId),
        eq(teacherAssignments.courseId, batchRow.courseId),
        or(eq(teacherAssignments.batchId, batchId), isNull(teacherAssignments.batchId))
      )
    )
    .limit(1);

  return Boolean(assignment);
}

export async function getTeacherAssignedBatchIds(userId: string): Promise<string[]> {
  const assignments = await db
    .select({
      courseId: teacherAssignments.courseId,
      batchId: teacherAssignments.batchId,
    })
    .from(teacherAssignments)
    .where(eq(teacherAssignments.teacherId, userId));

  if (assignments.length === 0) return [];

  const batchIds = new Set<string>();
  const wholeCourseIds: string[] = [];

  for (const a of assignments) {
    if (a.batchId) batchIds.add(a.batchId);
    else wholeCourseIds.push(a.courseId);
  }

  if (wholeCourseIds.length > 0) {
    const courseBatches = await db
      .select({ id: batches.id, courseId: batches.courseId })
      .from(batches);
    for (const b of courseBatches) {
      if (wholeCourseIds.includes(b.courseId)) {
        batchIds.add(b.id);
      }
    }
  }

  return Array.from(batchIds);
}
