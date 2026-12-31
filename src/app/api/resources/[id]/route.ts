import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  courses,
  enrollments,
  resourceAttachments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
  students,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';
import { createPresignedReadUrl, isR2Configured } from '@/lib/storage/r2';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const [row] = await db
      .select({
        resource: resources,
        courseName: courses.name,
        courseNameBn: courses.nameBn,
        authorName: users.name,
      })
      .from(resources)
      .innerJoin(courses, eq(resources.courseId, courses.id))
      .leftJoin(users, eq(resources.createdByUserId, users.id))
      .where(eq(resources.id, id))
      .limit(1);

    if (!row) return apiError('Resource not found.', 404);

    const user = guard.session.user;
    const [atts, grants] = await Promise.all([
      db.select().from(resourceAttachments).where(eq(resourceAttachments.resourceId, id)),
      db.select().from(resourceGrants).where(eq(resourceGrants.resourceId, id)),
    ]);
    const activeGrants = grants.filter((g) => !g.isRevoked);

    if (user.role === 'teacher') {
      const isAuthor = row.resource.createdByUserId === user.id;
      if (!isAuthor) {
        const assigned = await db
          .select({ id: teacherAssignments.id })
          .from(teacherAssignments)
          .where(
            and(
              eq(teacherAssignments.teacherId, user.id),
              eq(teacherAssignments.courseId, row.resource.courseId)
            )
          )
          .limit(1);
        if (assigned.length === 0) {
          return apiError('You do not have permission to view this resource.', 403);
        }
      }
    } else if (user.role === 'user') {
      const userStudents = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.parentId, user.id));

      if (userStudents.length === 0) {
        return apiError('You do not have access to this resource.', 403);
      }

      const studentIds = userStudents.map((s) => s.id);
      const enrRows = await db
        .select()
        .from(enrollments)
        .where(and(inArray(enrollments.studentId, studentIds), eq(enrollments.isActive, true)));

      const activeEnrs = enrRows.filter((e) => getEnrollmentAccessState(e).hasAccess);
      const courseIds = new Set(activeEnrs.map((e) => e.courseId));
      const batchIds = new Set(activeEnrs.map((e) => e.batchId));
      const studentIdSet = new Set(studentIds);

      const grantMatched = activeGrants.some(
        (g) =>
          (g.targetType === 'student' && g.studentId && studentIdSet.has(g.studentId)) ||
          (g.targetType === 'batch' && g.batchId && batchIds.has(g.batchId)) ||
          (g.targetType === 'course' && g.courseId && courseIds.has(g.courseId))
      );

      if (!grantMatched) {
        return apiError('You do not have access to this resource.', 403);
      }

      if (row.resource.enrollmentScopeMode === 'snapshot_current') {
        const snapRows = await db
          .select({ studentId: resourceStudentSnapshots.studentId })
          .from(resourceStudentSnapshots)
          .where(
            and(
              eq(resourceStudentSnapshots.resourceId, id),
              eq(resourceStudentSnapshots.isRevoked, false)
            )
          );
        const snapIds = new Set(snapRows.map((s) => s.studentId));
        if (!studentIds.some((sid) => snapIds.has(sid))) {
          return apiError('You do not have access to this resource.', 403);
        }
      }
    }

    const enrichedAttachments = await Promise.all(
      atts
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(async (att) => {
          let viewUrl: string | null = att.externalUrl || null;
          let downloadUrl: string | null = null;
          if (att.r2Key && isR2Configured()) {
            viewUrl = await createPresignedReadUrl({ key: att.r2Key }).catch(() => null);
            if (att.allowDownload || row.resource.allowDownload) {
              downloadUrl = await createPresignedReadUrl({
                key: att.r2Key,
                downloadFileName: att.fileName,
              }).catch(() => null);
            }
          }
          return {
            ...att,
            viewUrl,
            downloadUrl,
          };
        })
    );

    return NextResponse.json({
      resource: {
        ...row.resource,
        courseName: row.courseName,
        courseNameBn: row.courseNameBn,
        authorName: row.authorName,
        attachments: enrichedAttachments,
        grants: activeGrants,
      },
    });
  } catch (err) {
    return handleRouteError(err, 'Could not load resource.');
  }
}
