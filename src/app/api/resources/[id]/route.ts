import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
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
  students,
  teacherAssignments,
  users,
} from '@/db/schema';
import { requireTeacher, requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';
import { createPresignedReadUrl, deleteR2Object, isR2Configured } from '@/lib/storage/r2';
import { apiError, handleRouteError } from '@/lib/api/errors';

const updateResourceSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  allowDownload: z.boolean().optional(),
  enrollmentScopeMode: z.enum(['dynamic_all', 'snapshot_current']).optional(),
  attachmentUpdates: z
    .array(
      z.object({
        id: z.string().uuid(),
        allowDownload: z.boolean(),
      })
    )
    .optional(),
  addAttachments: z
    .array(
      z.object({
        mediaType: z.enum(['audio', 'video', 'image', 'pdf', 'file', 'external_link']),
        fileName: z.string().trim().min(1),
        mimeType: z.string().optional(),
        fileSizeBytes: z.number().optional(),
        r2Key: z.string().optional(),
        externalUrl: z.string().optional(),
        allowDownload: z.boolean().optional().default(false),
      })
    )
    .optional(),
  removeAttachmentIds: z.array(z.string().uuid()).optional(),
});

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

    const isStaff = user.role === 'admin' || user.role === 'teacher';
    const batchGrantIds = Array.from(
      new Set(
        activeGrants
          .filter((g) => g.targetType === 'batch' && g.batchId)
          .map((g) => g.batchId!)
      )
    );
    const batchRows =
      batchGrantIds.length > 0
        ? await db
            .select({ name: batches.name })
            .from(batches)
            .where(inArray(batches.id, batchGrantIds))
        : [];
    const batchNames = batchRows.map((b) => b.name);

    const enrichedAttachments = await Promise.all(
      atts
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(async (att) => {
          let viewUrl: string | null = att.externalUrl || null;
          let downloadUrl: string | null = null;
          if (att.r2Key && isR2Configured()) {
            viewUrl = await createPresignedReadUrl({ key: att.r2Key }).catch(() => null);
            // Teachers & admins can always download regardless of student toggle
            if (isStaff || att.allowDownload || row.resource.allowDownload) {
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
        batchNames,
        authorName: row.authorName,
        attachments: enrichedAttachments,
        grants: activeGrants,
      },
    });
  } catch (err) {
    return handleRouteError(err, 'Could not load resource.');
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = updateResourceSchema.parse(body);

    const [existing] = await db
      .select({ id: resources.id, courseId: resources.courseId, createdByUserId: resources.createdByUserId })
      .from(resources)
      .where(eq(resources.id, id))
      .limit(1);

    if (!existing) return apiError('Resource not found.', 404);

    if (guard.session.user.role !== 'admin') {
      const assigned = await db
        .select({ id: teacherAssignments.id })
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.teacherId, guard.session.user.id),
            eq(teacherAssignments.courseId, existing.courseId)
          )
        )
        .limit(1);
      if (assigned.length === 0 && existing.createdByUserId !== guard.session.user.id) {
        return apiError('You do not have permission to edit this resource.', 403);
      }
    }

    if (data.removeAttachmentIds && data.removeAttachmentIds.length > 0) {
      const toRemove = await db
        .select({ id: resourceAttachments.id, r2Key: resourceAttachments.r2Key })
        .from(resourceAttachments)
        .where(
          and(
            eq(resourceAttachments.resourceId, id),
            inArray(resourceAttachments.id, data.removeAttachmentIds)
          )
        );
      for (const att of toRemove) {
        if (att.r2Key) {
          await deleteR2Object(att.r2Key).catch((err) => {
            console.error('[R2] Failed to delete removed attachment:', att.r2Key, err);
          });
        }
      }
      if (toRemove.length > 0) {
        await db
          .delete(resourceAttachments)
          .where(
            and(
              eq(resourceAttachments.resourceId, id),
              inArray(resourceAttachments.id, toRemove.map((a) => a.id))
            )
          );
      }
    }

    if (data.attachmentUpdates && data.attachmentUpdates.length > 0) {
      for (const u of data.attachmentUpdates) {
        await db
          .update(resourceAttachments)
          .set({ allowDownload: u.allowDownload })
          .where(and(eq(resourceAttachments.id, u.id), eq(resourceAttachments.resourceId, id)));
      }
    }

    if (data.addAttachments && data.addAttachments.length > 0) {
      const currentAtts = await db
        .select({ sortOrder: resourceAttachments.sortOrder })
        .from(resourceAttachments)
        .where(eq(resourceAttachments.resourceId, id));
      const baseOrder = currentAtts.reduce((max, a) => Math.max(max, a.sortOrder), -1) + 1;

      await db.insert(resourceAttachments).values(
        data.addAttachments.map((a, idx) => ({
          resourceId: id,
          mediaType: a.mediaType,
          fileName: a.fileName,
          mimeType: a.mimeType || null,
          fileSizeBytes: a.fileSizeBytes ?? null,
          r2Key: a.r2Key || null,
          externalUrl: a.externalUrl || null,
          allowDownload: Boolean(a.allowDownload),
          sortOrder: baseOrder + idx,
        }))
      );
    }

    const updateValues: Partial<typeof resources.$inferInsert> = {};
    if (data.title !== undefined) updateValues.title = data.title;
    if (data.description !== undefined) updateValues.description = data.description || null;
    if (data.allowDownload !== undefined) updateValues.allowDownload = data.allowDownload;
    if (data.enrollmentScopeMode !== undefined) {
      updateValues.enrollmentScopeMode = data.enrollmentScopeMode;
    }

    if (Object.keys(updateValues).length > 0) {
      await db.update(resources).set(updateValues).where(eq(resources.id, id));
    }

    const [updated] = await db.select().from(resources).where(eq(resources.id, id)).limit(1);
    return NextResponse.json({ resource: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update resource.');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const [existing] = await db
      .select({ id: resources.id, courseId: resources.courseId, createdByUserId: resources.createdByUserId })
      .from(resources)
      .where(eq(resources.id, id))
      .limit(1);

    if (!existing) return apiError('Resource not found.', 404);

    if (guard.session.user.role !== 'admin') {
      const assigned = await db
        .select({ id: teacherAssignments.id })
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.teacherId, guard.session.user.id),
            eq(teacherAssignments.courseId, existing.courseId)
          )
        )
        .limit(1);
      if (assigned.length === 0 && existing.createdByUserId !== guard.session.user.id) {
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
