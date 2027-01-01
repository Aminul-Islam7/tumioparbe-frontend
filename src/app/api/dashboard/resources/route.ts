import { NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  batches,
  courses,
  enrollments,
  resourceAttachments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
  students,
  users,
} from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';
import { createPresignedReadUrl, isR2Configured } from '@/lib/storage/r2';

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

  const [resourceRows, attachments, snapshots, allBatches] = await Promise.all([
    db
      .select({
        resource: resources,
        courseName: courses.name,
        courseNameBn: courses.nameBn,
        authorName: users.name,
      })
      .from(resources)
      .innerJoin(courses, eq(resources.courseId, courses.id))
      .leftJoin(users, eq(resources.createdByUserId, users.id))
      .where(inArray(resources.id, candidateResourceIds))
      .orderBy(asc(resources.publishedAt)),
    db
      .select()
      .from(resourceAttachments)
      .where(inArray(resourceAttachments.resourceId, candidateResourceIds)),
    db
      .select()
      .from(resourceStudentSnapshots)
      .where(inArray(resourceStudentSnapshots.resourceId, candidateResourceIds)),
    db.select({ id: batches.id, name: batches.name }).from(batches),
  ]);

  const batchMap = new Map(allBatches.map((b) => [b.id, b.name]));
  const r2Ready = isR2Configured();

  const visibleRows = resourceRows.filter(({ resource }) => {
    if (resource.enrollmentScopeMode !== 'snapshot_current') return true;
    const snapIds = new Set(
      snapshots.filter((s) => s.resourceId === resource.id).map((s) => s.studentId)
    );
    return (
      studentIds.some((sid) => snapIds.has(sid)) ||
      activeStudentIds.some((sid) => snapIds.has(sid))
    );
  });

  const result = await Promise.all(
    visibleRows.map(async ({ resource, courseName, courseNameBn, authorName }) => {
      const rGrants = allGrants.filter((g) => g.resourceId === resource.id);
      const batchNames = Array.from(
        new Set(
          rGrants
            .filter((g) => g.targetType === 'batch' && g.batchId && batchMap.has(g.batchId))
            .map((g) => batchMap.get(g.batchId!)!)
        )
      );

      const enrichedAtts = await Promise.all(
        attachments
          .filter((a) => a.resourceId === resource.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(async (a) => {
            const allowDl = a.allowDownload || resource.allowDownload;
            let viewUrl: string | null = a.externalUrl || null;
            let downloadUrl: string | null = null;
            if (a.r2Key && r2Ready) {
              viewUrl = await createPresignedReadUrl({ key: a.r2Key }).catch(() => null);
              if (allowDl) {
                downloadUrl = await createPresignedReadUrl({
                  key: a.r2Key,
                  downloadFileName: a.fileName,
                }).catch(() => null);
              }
            }
            return {
              id: a.id,
              mediaType: a.mediaType,
              fileName: a.fileName,
              fileSizeBytes: a.fileSizeBytes,
              externalUrl: a.externalUrl,
              allowDownload: allowDl,
              viewUrl,
              downloadUrl,
            };
          })
      );

      return {
        id: resource.id,
        courseId: resource.courseId,
        courseName,
        courseNameBn,
        batchNames,
        authorName,
        title: resource.title,
        description: resource.description,
        allowDownload: resource.allowDownload,
        enrollmentScopeMode: resource.enrollmentScopeMode,
        publishedAt: resource.publishedAt,
        attachments: enrichedAtts,
      };
    })
  );

  return NextResponse.json({ resources: result });
}
