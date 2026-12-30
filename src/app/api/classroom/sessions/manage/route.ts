import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { announcements, batches, classSessions } from '@/db/schema';
import { isTeacherAssignedToBatch, requireTeacher } from '@/lib/auth/rbac';
import {
  createMeetSpace,
  endMeetActiveConference,
  hasGoogleMeetCredentials,
  lockMeetSpace,
} from '@/lib/meet/client';
import { getDhakaNowParts } from '@/lib/meet/lifecycle';
import { apiError, handleRouteError } from '@/lib/api/errors';

const manageSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('start_extra'),
    batchId: z.string().uuid(),
    durationMinutes: z.coerce.number().int().min(15).max(240).default(60),
    announcementText: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal('end_now'),
    sessionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('reschedule'),
    sessionId: z.string().uuid(),
    newStartAt: z.string().datetime(),
    newEndAt: z.string().datetime(),
    announcementText: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal('cancel'),
    sessionId: z.string().uuid(),
    reason: z.string().trim().max(300).optional(),
    announcementText: z.string().trim().max(1000).optional(),
  }),
]);

export async function POST(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = manageSchema.parse(body);
    const now = new Date();

    if (parsed.action === 'start_extra') {
      const allowed = await isTeacherAssignedToBatch(
        guard.session.user.id,
        guard.session.user.role,
        parsed.batchId
      );
      if (!allowed) return apiError('You are not assigned to this batch.', 403);

      const [batch] = await db
        .select()
        .from(batches)
        .where(eq(batches.id, parsed.batchId))
        .limit(1);
      if (!batch) return apiError('Batch not found.', 404);

      let meetSpaceName: string | null = null;
      let meetUrl: string | null = batch.fallbackClassLink || null;
      if ((await hasGoogleMeetCredentials())) {
        try {
          const space = await createMeetSpace();
          meetSpaceName = space.name;
          meetUrl = space.meetingUri;
        } catch (err) {
          console.error('[start_extra] Google Meet creation failed:', err);
        }
      }

      const { sessionDate } = getDhakaNowParts(now);
      const endAt = new Date(now.getTime() + parsed.durationMinutes * 60 * 1000);

      const [created] = await db
        .insert(classSessions)
        .values({
          batchId: batch.id,
          sessionDate,
          scheduledStartAt: now,
          scheduledEndAt: endAt,
          status: 'live',
          isExtraClass: true,
          meetSpaceName,
          meetUrl,
          startedAt: now,
          createdByUserId: guard.session.user.id,
        })
        .returning();

      if (parsed.announcementText) {
        await db.insert(announcements).values({
          courseId: batch.courseId,
          batchId: batch.id,
          sessionId: created.id,
          title: 'Extra Class Started',
          body: parsed.announcementText,
          createdByUserId: guard.session.user.id,
        });
      }

      return NextResponse.json({ session: created }, { status: 201 });
    }

    const [session] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.id, parsed.sessionId))
      .limit(1);

    if (!session) return apiError('Class session not found.', 404);

    const allowed = await isTeacherAssignedToBatch(
      guard.session.user.id,
      guard.session.user.role,
      session.batchId
    );
    if (!allowed) return apiError('You are not assigned to this batch.', 403);

    const [batch] = await db
      .select()
      .from(batches)
      .where(eq(batches.id, session.batchId))
      .limit(1);

    if (parsed.action === 'end_now') {
      if (session.meetSpaceName) {
        await endMeetActiveConference(session.meetSpaceName);
        await lockMeetSpace(session.meetSpaceName);
      }
      const [updated] = await db
        .update(classSessions)
        .set({ status: 'ended', endedAt: now, updatedAt: now })
        .where(eq(classSessions.id, session.id))
        .returning();
      return NextResponse.json({ session: updated });
    }

    if (parsed.action === 'reschedule') {
      const newStart = new Date(parsed.newStartAt);
      const newEnd = new Date(parsed.newEndAt);
      const isWithinTenMin = newStart.getTime() - now.getTime() <= 10 * 60 * 1000;

      let meetSpaceName = session.meetSpaceName;
      let meetUrl = session.meetUrl;
      if (isWithinTenMin && !meetUrl && (await hasGoogleMeetCredentials())) {
        try {
          const space = await createMeetSpace();
          meetSpaceName = space.name;
          meetUrl = space.meetingUri;
        } catch {
          // fallback below
        }
      }
      if (isWithinTenMin && !meetUrl) {
        meetUrl = batch?.fallbackClassLink || null;
      }

      const [updated] = await db
        .update(classSessions)
        .set({
          rescheduledStartAt: newStart,
          rescheduledEndAt: newEnd,
          status: isWithinTenMin ? 'starting' : 'scheduled',
          meetSpaceName,
          meetUrl,
          updatedAt: now,
        })
        .where(eq(classSessions.id, session.id))
        .returning();

      if (parsed.announcementText && batch) {
        await db.insert(announcements).values({
          courseId: batch.courseId,
          batchId: batch.id,
          sessionId: session.id,
          title: 'Class Rescheduled',
          body: parsed.announcementText,
          createdByUserId: guard.session.user.id,
        });
      }

      return NextResponse.json({ session: updated });
    }

    // cancel
    if (session.meetSpaceName) {
      await endMeetActiveConference(session.meetSpaceName);
      await lockMeetSpace(session.meetSpaceName);
    }

    const [updated] = await db
      .update(classSessions)
      .set({
        status: 'cancelled',
        cancelReason: parsed.reason || null,
        endedAt: now,
        updatedAt: now,
      })
      .where(eq(classSessions.id, session.id))
      .returning();

    if (parsed.announcementText && batch) {
      await db.insert(announcements).values({
        courseId: batch.courseId,
        batchId: batch.id,
        sessionId: session.id,
        title: 'Class Cancelled',
        body: parsed.announcementText,
        createdByUserId: guard.session.user.id,
      });
    }

    return NextResponse.json({ session: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update class session.');
  }
}
