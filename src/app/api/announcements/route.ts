import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { announcements, batches } from '@/db/schema';
import { isTeacherAssignedToBatch, requireTeacher } from '@/lib/auth/rbac';
import { apiError, handleRouteError } from '@/lib/api/errors';

const createAnnouncementSchema = z.object({
  courseId: z.string().uuid(),
  batchId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(2).max(4000),
  isPinned: z.boolean().optional().default(false),
});

export async function GET(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const batchId = url.searchParams.get('batchId');

  const rows = batchId
    ? await db
        .select()
        .from(announcements)
        .where(eq(announcements.batchId, batchId))
        .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
        .limit(50)
    : await db
        .select()
        .from(announcements)
        .orderBy(desc(announcements.createdAt))
        .limit(50);

  return NextResponse.json({ announcements: rows });
}

export async function POST(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = createAnnouncementSchema.parse(body);

    if (data.batchId) {
      const allowed = await isTeacherAssignedToBatch(
        guard.session.user.id,
        guard.session.user.role,
        data.batchId
      );
      if (!allowed) return apiError('You are not assigned to this batch.', 403);
    } else if (guard.session.user.role !== 'admin') {
      const [anyBatch] = await db
        .select({ id: batches.id })
        .from(batches)
        .where(eq(batches.courseId, data.courseId))
        .limit(1);
      if (!anyBatch) return apiError('Course not found.', 404);
      const allowed = await isTeacherAssignedToBatch(
        guard.session.user.id,
        guard.session.user.role,
        anyBatch.id
      );
      if (!allowed) return apiError('You are not assigned to this course.', 403);
    }

    const [created] = await db
      .insert(announcements)
      .values({
        courseId: data.courseId,
        batchId: data.batchId || null,
        title: data.title,
        body: data.body,
        isPinned: data.isPinned,
        createdByUserId: guard.session.user.id,
      })
      .returning();

    return NextResponse.json({ announcement: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not post announcement.');
  }
}

export async function DELETE(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) return apiError('Announcement ID is required.', 400);

  await db.delete(announcements).where(eq(announcements.id, id));
  return NextResponse.json({ success: true });
}
