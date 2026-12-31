import { NextResponse } from 'next/server';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  courses,
  enrollments,
  resourceAttachments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
  students,
} from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';

export async function GET() {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const userStudents = await db
    .select({ id: students.id, name: students.name })
    .from(students)
    .where(eq(students.parentId, guard.session.user.id));

  if (userStudents.length === 0) {
    return NextResponse.json({ resources: [] });
  }

  const studentIds = userStudents.map((s) => s.id);
  const enrRows = await db
    .select({
      enrollment: enrollments,
      courseName: courses.name,
      courseNameBn: courses.nameBn,
    })
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .where(and(inArray(enrollments.studentId, studentIds), eq(enrollments.isActive, true)));

  const activeEnrs = enrRows.filter((r) => getEnrollmentAccessState(r.enrollment).hasAccess);
  const courseIds = Array.from(new Set(activeEnrs.map((r) => r.enrollment.courseId)));
  const batchIds = Array.from(new Set(activeEnrs.map((r) => r.enrollment.batchId)));
  const activeStudentIds = Array.from(new Set(activeEnrs.map((r) => r.enrollment.studentId)));

  const grantFilters = [];
  if (courseIds.length > 0) grantFilters.push(inArray(resourceGrants.courseId, courseIds));
  if (batchIds.length > 0) grantFilters.push(inArray(resourceGrants.batchId, batchIds));
  grantFilters.push(inArray(resourceGrants.studentId, studentIds));

  const allGrants = await db
    .select()
    .from(resourceGrants)
    .where(eq(resourceGrants.isRevoked, false));

  const candidateResourceIds = Array.from(
    new Set(
      allGrants
        .filter((g) => {
          if (g.targetType === 'student' && g.studentId && studentIds.includes(g.studentId)) {
            return true;
          }
          if (g.targetType === 'batch' && g.batchId && batchIds.includes(g.batchId)) {
            return true;
          }
          if (g.targetType === 'course' && g.courseId && courseIds.includes(g.courseId)) {
            return true;
          }
          return false;
        })
        .map((g) => g.resourceId)
    )
  );

  if (candidateResourceIds.length === 0) {
    return NextResponse.json({ resources: [] });
  }

  const [resourceRows, attachments, snapshots] = await Promise.all([
    db
      .select({
        resource: resources,
        courseName: courses.name,
        courseNameBn: courses.nameBn,
      })
      .from(resources)
      .innerJoin(courses, eq(resources.courseId, courses.id))
      .where(inArray(resources.id, candidateResourceIds))
      .orderBy(desc(resources.publishedAt)),
    db
      .select()
      .from(resourceAttachments)
      .where(inArray(resourceAttachments.resourceId, candidateResourceIds)),
    db
      .select()
      .from(resourceStudentSnapshots)
      .where(inArray(resourceStudentSnapshots.resourceId, candidateResourceIds)),
  ]);

  const result = resourceRows
    .filter(({ resource }) => {
      if (resource.enrollmentScopeMode !== 'snapshot_current') return true;
      const snapIds = new Set(
        snapshots.filter((s) => s.resourceId === resource.id).map((s) => s.studentId)
      );
      return (
        studentIds.some((sid) => snapIds.has(sid)) ||
        activeStudentIds.some((sid) => snapIds.has(sid))
      );
    })
    .map(({ resource, courseName, courseNameBn }) => ({
      id: resource.id,
      courseId: resource.courseId,
      courseName,
      courseNameBn,
      title: resource.title,
      description: resource.description,
      allowDownload: resource.allowDownload,
      publishedAt: resource.publishedAt,
      attachments: attachments
        .filter((a) => a.resourceId === resource.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((a) => ({
          id: a.id,
          mediaType: a.mediaType,
          fileName: a.fileName,
          fileSizeBytes: a.fileSizeBytes,
          externalUrl: a.externalUrl,
          allowDownload: a.allowDownload || resource.allowDownload,
        })),
    }));

  return NextResponse.json({ resources: result });
}
