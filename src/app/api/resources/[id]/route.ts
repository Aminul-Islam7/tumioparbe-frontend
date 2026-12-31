import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  courses,
  resourceAttachments,
  resourceGrants,
  resources,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { createPresignedReadUrl, isR2Configured } from '@/lib/storage/r2';
import { apiError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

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
  if (user.role === 'teacher') {
    const assigned = await db
      .select({ id: teacherAssignments.id })
      .from(teacherAssignments)
      .where(eq(teacherAssignments.teacherId, user.id));
    const allowedCourseIds = new Set(assigned.map(() => row.resource.courseId));
    if (allowedCourseIds.size === 0 && row.resource.createdByUserId !== user.id) {
      return apiError('You do not have permission to view this resource.', 403);
    }
  } else if (user.role === 'user') {
    // Allow access check via grants/enrollments? Keep teacher/admin detail view strict
    return apiError('Forbidden.', 403);
  }

  const [atts, grants] = await Promise.all([
    db.select().from(resourceAttachments).where(eq(resourceAttachments.resourceId, id)),
    db.select().from(resourceGrants).where(eq(resourceGrants.resourceId, id)),
  ]);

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
      grants: grants.filter((g) => !g.isRevoked),
    },
  });
}
