import { NextResponse } from 'next/server';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import {
  announcements,
  attendanceRecords,
  batchSchedules,
  batches,
  classSessions,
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
import { calculateRenewalPricing, getEnrollmentAccessState } from '@/lib/payments/pricing';
import { syncBatchLiveSession } from '@/lib/meet/lifecycle';
import { createPresignedReadUrl, isR2Configured } from '@/lib/storage/r2';
import { apiError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ enrollmentId: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const { enrollmentId } = await context.params;

  const [row] = await db
    .select({
      enrollment: enrollments,
      student: students,
      course: courses,
      batch: batches,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (!row) return apiError('Classroom not found.', 404);
  if (
    guard.session.user.role !== 'admin' &&
    row.student.parentId !== guard.session.user.id
  ) {
    return apiError('You do not have access to this classroom.', 403);
  }

  const accessState = getEnrollmentAccessState(row.enrollment);
  const schedules = await db
    .select()
    .from(batchSchedules)
    .where(and(eq(batchSchedules.batchId, row.batch.id), eq(batchSchedules.isActive, true)));

  const renewalPreview = await calculateRenewalPricing({ enrollmentId: row.enrollment.id }).catch(
    () => null
  );

  // If expired, return locked metadata ONLY (no Meet link, no WhatsApp link, no resources)
  if (!accessState.hasAccess) {
    return NextResponse.json({
      locked: true,
      enrollment: {
        id: row.enrollment.id,
        accessEndsAt: row.enrollment.accessEndsAt,
        pendingDeductionDays: row.enrollment.pendingDeductionDays,
      },
      student: { id: row.student.id, name: row.student.name },
      course: { id: row.course.id, name: row.course.name, nameBn: row.course.nameBn },
      batch: { id: row.batch.id, name: row.batch.name, timingDisplay: row.batch.timingDisplay },
      schedules,
      accessState,
      renewalPreview,
    });
  }

  const liveSession = await syncBatchLiveSession(row.batch.id).catch(() => null);

  const batchAnnouncements = await db
    .select({
      id: announcements.id,
      courseId: announcements.courseId,
      batchId: announcements.batchId,
      title: announcements.title,
      body: announcements.body,
      isPinned: announcements.isPinned,
      createdAt: announcements.createdAt,
      authorName: users.name,
    })
    .from(announcements)
    .leftJoin(users, eq(announcements.createdByUserId, users.id))
    .where(
      and(
        eq(announcements.courseId, row.course.id),
        or(eq(announcements.batchId, row.batch.id), isNull(announcements.batchId))
      )
    )
    .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
    .limit(30);

  // Resolve accessible resources for this student/batch/course
  const activeGrants = await db
    .select()
    .from(resourceGrants)
    .where(
      and(
        eq(resourceGrants.isRevoked, false),
        or(
          and(eq(resourceGrants.targetType, 'course'), eq(resourceGrants.courseId, row.course.id)),
          and(eq(resourceGrants.targetType, 'batch'), eq(resourceGrants.batchId, row.batch.id)),
          and(eq(resourceGrants.targetType, 'student'), eq(resourceGrants.studentId, row.student.id))
        )
      )
    );

  const snapshotRows = await db
    .select()
    .from(resourceStudentSnapshots)
    .where(
      and(
        eq(resourceStudentSnapshots.studentId, row.student.id),
        eq(resourceStudentSnapshots.isRevoked, false)
      )
    );

  const grantMap = new Map<string, Date>();
  for (const g of activeGrants) {
    const prev = grantMap.get(g.resourceId);
    if (!prev || g.grantedAt > prev) grantMap.set(g.resourceId, g.grantedAt);
  }
  const snapshotMap = new Map<string, Date>();
  for (const s of snapshotRows) {
    snapshotMap.set(s.resourceId, s.grantedAt);
  }

  const candidateIds = Array.from(new Set([...Array.from(grantMap.keys()), ...Array.from(snapshotMap.keys())]));
  let accessibleResources: Array<Record<string, unknown>> = [];

  if (candidateIds.length > 0) {
    const resRows = await db
      .select()
      .from(resources)
      .where(inArray(resources.id, candidateIds))
      .orderBy(desc(resources.publishedAt));

    const validResources = resRows.filter((r) => {
      if (r.enrollmentScopeMode === 'snapshot_current') {
        return snapshotMap.has(r.id);
      }
      return grantMap.has(r.id);
    });

    const attRows =
      validResources.length > 0
        ? await db
            .select()
            .from(resourceAttachments)
            .where(
              inArray(
                resourceAttachments.resourceId,
                validResources.map((r) => r.id)
              )
            )
        : [];

    const r2Ready = isR2Configured();
    accessibleResources = await Promise.all(
      validResources.map(async (r) => {
        const effectiveAt =
          snapshotMap.get(r.id) ?? grantMap.get(r.id) ?? r.publishedAt;
        const myAttachments = await Promise.all(
          attRows
            .filter((a) => a.resourceId === r.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map(async (a) => {
              let viewUrl = a.externalUrl || null;
              let downloadUrl: string | null = null;
              if (a.r2Key && r2Ready) {
                viewUrl = await createPresignedReadUrl({ key: a.r2Key }).catch(() => null);
                if (r.allowDownload) {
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
                mimeType: a.mimeType,
                fileSizeBytes: a.fileSizeBytes,
                durationSeconds: a.durationSeconds,
                viewUrl,
                downloadUrl,
              };
            })
        );

        return {
          id: r.id,
          title: r.title,
          description: r.description,
          allowDownload: r.allowDownload,
          effectiveTimestamp: effectiveAt.toISOString(),
          attachments: myAttachments,
        };
      })
    );
  }

  // Attendance history for this student in this enrollment
  const attendance = await db
    .select({
      id: attendanceRecords.id,
      status: attendanceRecords.status,
      firstJoinedAt: attendanceRecords.firstJoinedAt,
      source: attendanceRecords.source,
      sessionDate: classSessions.sessionDate,
      scheduledStartAt: classSessions.scheduledStartAt,
    })
    .from(attendanceRecords)
    .innerJoin(classSessions, eq(attendanceRecords.sessionId, classSessions.id))
    .where(eq(attendanceRecords.enrollmentId, row.enrollment.id))
    .orderBy(desc(classSessions.sessionDate))
    .limit(30);

  return NextResponse.json({
    locked: false,
    enrollment: {
      id: row.enrollment.id,
      accessEndsAt: row.enrollment.accessEndsAt,
      pendingDeductionDays: row.enrollment.pendingDeductionDays,
    },
    student: { id: row.student.id, name: row.student.name },
    course: { id: row.course.id, name: row.course.name, nameBn: row.course.nameBn },
    batch: {
      id: row.batch.id,
      name: row.batch.name,
      timingDisplay: row.batch.timingDisplay,
      whatsappGroupLink: row.batch.whatsappGroupLink,
    },
    schedules,
    accessState,
    renewalPreview,
    liveSession,
    announcements: batchAnnouncements,
    resources: accessibleResources,
    attendance,
  });
}
