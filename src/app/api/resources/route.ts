import { NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  batches,
  courses,
  enrollments,
  resourceAttachments,
  resourceGrants,
  resourceStudentSnapshots,
  resources,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireTeacher } from '@/lib/auth/rbac';
import { createPresignedReadUrl, deleteR2Object, isR2Configured } from '@/lib/storage/r2';
import { isSafeHttpUrl } from '@/lib/security';
import { apiError, handleRouteError } from '@/lib/api/errors';

const createResourceSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  allowDownload: z.boolean().optional().default(false),
  enrollmentScopeMode: z.enum(['dynamic_all', 'snapshot_current']).default('dynamic_all'),
  targetType: z.enum(['course', 'batch', 'student']),
  batchIds: z.array(z.string().uuid()).optional(),
  studentIds: z.array(z.string().uuid()).optional(),
  attachments: z.array(
    z.object({
      mediaType: z.enum(['audio', 'video', 'image', 'pdf', 'file', 'external_link']),
      fileName: z.string().trim().min(1),
      mimeType: z.string().optional(),
      fileSizeBytes: z.number().optional(),
      r2Key: z.string().optional(),
      externalUrl: z
        .string()
        .refine(isSafeHttpUrl, 'External URL must use http:// or https://')
        .optional(),
      durationSeconds: z.number().int().optional(),
      allowDownload: z.boolean().optional().default(false),
    })
  ),
});

async function getTeacherCourseIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ courseId: teacherAssignments.courseId })
    .from(teacherAssignments)
    .where(eq(teacherAssignments.teacherId, userId));
  return Array.from(new Set(rows.map((r) => r.courseId)));
}

export async function GET(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const courseId = url.searchParams.get('courseId');

  let rows;
  if (guard.session.user.role === 'admin') {
    const baseQuery = db
      .select({
        resource: resources,
        courseName: courses.name,
        courseNameBn: courses.nameBn,
        authorName: users.name,
      })
      .from(resources)
      .innerJoin(courses, eq(resources.courseId, courses.id))
      .leftJoin(users, eq(resources.createdByUserId, users.id));
    rows = courseId
      ? await baseQuery.where(eq(resources.courseId, courseId)).orderBy(asc(resources.publishedAt)).limit(100)
      : await baseQuery.orderBy(asc(resources.publishedAt)).limit(100);
  } else {
    const allowedCourseIds = await getTeacherCourseIds(guard.session.user.id);
    if (allowedCourseIds.length === 0) return NextResponse.json({ resources: [] });
    if (courseId && !allowedCourseIds.includes(courseId)) {
      return apiError('You are not assigned to this course.', 403);
    }
    const baseQuery = db
      .select({
        resource: resources,
        courseName: courses.name,
        courseNameBn: courses.nameBn,
        authorName: users.name,
      })
      .from(resources)
      .innerJoin(courses, eq(resources.courseId, courses.id))
      .leftJoin(users, eq(resources.createdByUserId, users.id));
    rows = courseId
      ? await baseQuery.where(eq(resources.courseId, courseId)).orderBy(asc(resources.publishedAt)).limit(100)
      : await baseQuery
          .where(inArray(resources.courseId, allowedCourseIds))
          .orderBy(asc(resources.publishedAt))
          .limit(100);
  }

  if (rows.length === 0) return NextResponse.json({ resources: [] });

  const ids = rows.map((r) => r.resource.id);
  const [atts, grants, allBatches, snapshots, activeEnrs] = await Promise.all([
    db.select().from(resourceAttachments).where(inArray(resourceAttachments.resourceId, ids)),
    db.select().from(resourceGrants).where(inArray(resourceGrants.resourceId, ids)),
    db.select({ id: batches.id, name: batches.name }).from(batches),
    db
      .select({
        resourceId: resourceStudentSnapshots.resourceId,
        studentId: resourceStudentSnapshots.studentId,
      })
      .from(resourceStudentSnapshots)
      .where(
        and(
          inArray(resourceStudentSnapshots.resourceId, ids),
          eq(resourceStudentSnapshots.isRevoked, false)
        )
      ),
    db
      .select({
        courseId: enrollments.courseId,
        batchId: enrollments.batchId,
        studentId: enrollments.studentId,
      })
      .from(enrollments)
      .where(eq(enrollments.isActive, true)),
  ]);

  const batchMap = new Map(allBatches.map((b) => [b.id, b.name]));
  const r2Ready = isR2Configured();

  const enriched = await Promise.all(
    rows.map(async ({ resource: r, courseName, courseNameBn, authorName }) => {
      const rGrants = grants.filter((g) => g.resourceId === r.id && !g.isRevoked);
      const batchNames = Array.from(
        new Set(
          rGrants
            .filter((g) => g.targetType === 'batch' && g.batchId && batchMap.has(g.batchId))
            .map((g) => batchMap.get(g.batchId!)!)
        )
      );

      let missingNewcomerCount = 0;
      if (r.enrollmentScopeMode === 'snapshot_current') {
        const hasCourseGrant = rGrants.some((g) => g.targetType === 'course');
        const batchIds = new Set(
          rGrants.filter((g) => g.targetType === 'batch' && g.batchId).map((g) => g.batchId!)
        );
        if (hasCourseGrant || batchIds.size > 0) {
          const snapSet = new Set(
            snapshots.filter((s) => s.resourceId === r.id).map((s) => s.studentId)
          );
          const missingSet = new Set<string>();
          for (const e of activeEnrs) {
            const matches = hasCourseGrant ? e.courseId === r.courseId : batchIds.has(e.batchId);
            if (matches && !snapSet.has(e.studentId)) {
              missingSet.add(e.studentId);
            }
          }
          missingNewcomerCount = missingSet.size;
        }
      }

      const enrichedAtts = await Promise.all(
        atts
          .filter((a) => a.resourceId === r.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(async (a) => {
            const allowDl = a.allowDownload || r.allowDownload;
            let viewUrl: string | null = a.externalUrl || null;
            let downloadUrl: string | null = null;
            if (a.r2Key && r2Ready) {
              viewUrl = await createPresignedReadUrl({ key: a.r2Key }).catch(() => null);
              // Teachers & admins can always download regardless of student toggle
              downloadUrl = await createPresignedReadUrl({
                key: a.r2Key,
                downloadFileName: a.fileName,
              }).catch(() => null);
            }
            return {
              ...a,
              allowDownload: allowDl,
              viewUrl,
              downloadUrl,
            };
          })
      );

      return {
        ...r,
        courseName,
        courseNameBn,
        authorName,
        batchNames,
        missingNewcomerCount,
        attachments: enrichedAtts,
        grants: rGrants,
      };
    })
  );

  return NextResponse.json({ resources: enriched });
}

export async function POST(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = createResourceSchema.parse(body);

    if (guard.session.user.role !== 'admin') {
      const allowedCourseIds = await getTeacherCourseIds(guard.session.user.id);
      if (!allowedCourseIds.includes(data.courseId)) {
        return apiError('You are not assigned to this course.', 403);
      }
    }

    const anyDownloadable =
      data.allowDownload || data.attachments.some((a) => Boolean(a.allowDownload));

    const [created] = await db
      .insert(resources)
      .values({
        courseId: data.courseId,
        title: data.title,
        description: data.description || null,
        allowDownload: anyDownloadable,
        enrollmentScopeMode: data.enrollmentScopeMode,
        createdByUserId: guard.session.user.id,
      })
      .returning();

    if (data.attachments.length > 0) {
      await db.insert(resourceAttachments).values(
        data.attachments.map((a, idx) => ({
          resourceId: created.id,
          mediaType: a.mediaType,
          fileName: a.fileName,
          mimeType: a.mimeType || null,
          fileSizeBytes: a.fileSizeBytes ?? null,
          r2Key: a.r2Key || null,
          externalUrl: a.externalUrl || null,
          durationSeconds: a.durationSeconds ?? null,
          allowDownload: Boolean(a.allowDownload),
          sortOrder: idx,
        }))
      );
    }

    const snapshotStudentIds = new Set<string>();

    if (data.targetType === 'course') {
      await db.insert(resourceGrants).values({
        resourceId: created.id,
        targetType: 'course',
        courseId: data.courseId,
        grantedByUserId: guard.session.user.id,
      });

      if (data.enrollmentScopeMode === 'snapshot_current') {
        const enrolled = await db
          .select({ studentId: enrollments.studentId })
          .from(enrollments)
          .where(and(eq(enrollments.courseId, data.courseId), eq(enrollments.isActive, true)));
        enrolled.forEach((e) => snapshotStudentIds.add(e.studentId));
      }
    } else if (data.targetType === 'batch' && data.batchIds?.length) {
      await db.insert(resourceGrants).values(
        data.batchIds.map((bId) => ({
          resourceId: created.id,
          targetType: 'batch' as const,
          batchId: bId,
          grantedByUserId: guard.session.user.id,
        }))
      );

      if (data.enrollmentScopeMode === 'snapshot_current') {
        const enrolled = await db
          .select({ studentId: enrollments.studentId })
          .from(enrollments)
          .where(
            and(inArray(enrollments.batchId, data.batchIds), eq(enrollments.isActive, true))
          );
        enrolled.forEach((e) => snapshotStudentIds.add(e.studentId));
      }
    } else if (data.targetType === 'student' && data.studentIds?.length) {
      await db.insert(resourceGrants).values(
        data.studentIds.map((sId) => ({
          resourceId: created.id,
          targetType: 'student' as const,
          studentId: sId,
          grantedByUserId: guard.session.user.id,
        }))
      );
      data.studentIds.forEach((sId) => snapshotStudentIds.add(sId));
    }

    if (data.enrollmentScopeMode === 'snapshot_current' && snapshotStudentIds.size > 0) {
      await db
        .insert(resourceStudentSnapshots)
        .values(
          Array.from(snapshotStudentIds).map((studentId) => ({
            resourceId: created.id,
            studentId,
          }))
        )
        .onConflictDoNothing();
    }

    return NextResponse.json({ resource: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not publish resource.');
  }
}

export async function DELETE(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return apiError('Resource ID required.', 400);

    const [existing] = await db
      .select({ id: resources.id, courseId: resources.courseId, createdByUserId: resources.createdByUserId })
      .from(resources)
      .where(eq(resources.id, id))
      .limit(1);

    if (!existing) return apiError('Resource not found.', 404);

    if (guard.session.user.role !== 'admin') {
      const allowedCourseIds = await getTeacherCourseIds(guard.session.user.id);
      if (!allowedCourseIds.includes(existing.courseId)) {
        return apiError('You do not have permission to delete this resource.', 403);
      }
    }

    const atts = await db
      .select({ r2Key: resourceAttachments.r2Key })
      .from(resourceAttachments)
      .where(eq(resourceAttachments.resourceId, id));

    const r2Keys = atts.map((a) => a.r2Key).filter((k): k is string => Boolean(k));
    await Promise.all(
      r2Keys.map((key) =>
        deleteR2Object(key).catch((err) => {
          console.error('[R2] Failed to delete resource object:', key, err);
        })
      )
    );

    await db.delete(resources).where(eq(resources.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not delete resource.');
  }
}
