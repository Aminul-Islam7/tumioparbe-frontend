import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batchSchedules, batches, classSessions } from '@/db/schema';
import {
  createMeetSpace,
  getMeetSpace,
  hasGoogleMeetCredentials,
  lockMeetSpace,
} from './client';

const TEN_MIN_MS = 10 * 60 * 1000;
const THIRTY_SEC_MS = 30 * 1000;
const SIXTY_MIN_MS = 60 * 60 * 1000;

/**
 * Get current date string (YYYY-MM-DD) and dayOfWeek (0=Sun..6=Sat) in Asia/Dhaka (+06:00).
 */
export function getDhakaNowParts(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  });
  const parts = formatter.formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value || 'Sun';
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    sessionDate: `${year}-${month}-${day}`,
    dayOfWeek: map[weekdayStr] ?? 0,
  };
}

function dhakaTimeToDate(sessionDate: string, hhmm: string): Date {
  // Asia/Dhaka is UTC+06:00 with no DST
  return new Date(`${sessionDate}T${hhmm}:00+06:00`);
}

export async function ensureTodaysSessionsForBatch(batchId: string) {
  const { sessionDate, dayOfWeek } = getDhakaNowParts();

  const todaysSchedules = await db
    .select()
    .from(batchSchedules)
    .where(
      and(
        eq(batchSchedules.batchId, batchId),
        eq(batchSchedules.dayOfWeek, dayOfWeek),
        eq(batchSchedules.isActive, true)
      )
    );

  for (const sched of todaysSchedules) {
    const scheduledStartAt = dhakaTimeToDate(sessionDate, sched.startTime);
    const scheduledEndAt = dhakaTimeToDate(sessionDate, sched.endTime);

    await db
      .insert(classSessions)
      .values({
        batchId,
        scheduleId: sched.id,
        sessionDate,
        scheduledStartAt,
        scheduledEndAt,
        status: 'scheduled',
      })
      .onConflictDoNothing();
  }
}

export interface LiveSessionState {
  sessionId: string;
  batchId: string;
  status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
  effectiveStartAt: string;
  effectiveEndAt: string;
  meetUrl: string | null;
  startedAt: string | null;
  endedAt: string | null;
  isExtraClass: boolean;
  cancelReason: string | null;
}

/**
 * Lazy on-demand Google Meet lifecycle for a batch:
 * - Materializes today's scheduled class session
 * - Generates a fresh Meet link 10 min before scheduled/rescheduled start
 * - Polls spaces.get (throttled to 30s) to detect when everyone has left & auto-ends + locks space
 */
export async function syncBatchLiveSession(batchId: string): Promise<LiveSessionState | null> {
  await ensureTodaysSessionsForBatch(batchId);

  const { sessionDate } = getDhakaNowParts();
  const now = new Date();

  const todaysSessions = await db
    .select()
    .from(classSessions)
    .where(and(eq(classSessions.batchId, batchId), eq(classSessions.sessionDate, sessionDate)))
    .orderBy(desc(classSessions.createdAt));

  if (todaysSessions.length === 0) return null;

  // Prefer active (live/starting) > scheduled > most recent ended/cancelled
  const active =
    todaysSessions.find((s) => s.status === 'live' || s.status === 'starting') ||
    todaysSessions.find((s) => s.status === 'scheduled') ||
    todaysSessions[0];

  const effectiveStart = active.rescheduledStartAt ?? active.scheduledStartAt;
  const effectiveEnd = active.rescheduledEndAt ?? active.scheduledEndAt;

  let current = active;

  // 1. Transition scheduled -> starting/live 10 min before start
  if (
    current.status === 'scheduled' &&
    now.getTime() >= effectiveStart.getTime() - TEN_MIN_MS &&
    now.getTime() <= effectiveEnd.getTime() + 30 * 60 * 1000
  ) {
    let meetSpaceName = current.meetSpaceName;
    let meetUrl = current.meetUrl;

    if (!meetUrl) {
      if ((await hasGoogleMeetCredentials())) {
        try {
          const created = await createMeetSpace();
          meetSpaceName = created.name;
          meetUrl = created.meetingUri;
        } catch (err) {
          console.error('[meet-lifecycle] createMeetSpace failed:', err);
        }
      }
      if (!meetUrl) {
        const [batchRow] = await db
          .select({ fallbackClassLink: batches.fallbackClassLink })
          .from(batches)
          .where(eq(batches.id, batchId))
          .limit(1);
        meetUrl = batchRow?.fallbackClassLink || null;
      }
    }

    const nextStatus = now.getTime() >= effectiveStart.getTime() ? 'live' : 'starting';
    const [updated] = await db
      .update(classSessions)
      .set({
        status: nextStatus,
        meetSpaceName,
        meetUrl,
        startedAt: nextStatus === 'live' ? now : current.startedAt,
        updatedAt: now,
      })
      .where(eq(classSessions.id, current.id))
      .returning();
    if (updated) current = updated;
  }

  // 2. Transition starting -> live when start time arrives
  if (current.status === 'starting' && now.getTime() >= effectiveStart.getTime()) {
    const [updated] = await db
      .update(classSessions)
      .set({
        status: 'live',
        startedAt: current.startedAt ?? now,
        updatedAt: now,
      })
      .where(eq(classSessions.id, current.id))
      .returning();
    if (updated) current = updated;
  }

  // 3. Detect automatic class end when everyone leaves the Google Meet call (throttled 30s)
  if (current.status === 'live') {
    const shouldCheckMeet =
      current.meetSpaceName &&
      (await hasGoogleMeetCredentials()) &&
      (!current.lastMeetCheckAt ||
        now.getTime() - current.lastMeetCheckAt.getTime() >= THIRTY_SEC_MS);

    if (shouldCheckMeet && current.meetSpaceName) {
      const space = await getMeetSpace(current.meetSpaceName);
      const hasActiveConference = Boolean(space?.activeConference?.conferenceRecord);

      if (hasActiveConference && !current.meetActiveSeen) {
        const [updated] = await db
          .update(classSessions)
          .set({ meetActiveSeen: true, lastMeetCheckAt: now, updatedAt: now })
          .where(eq(classSessions.id, current.id))
          .returning();
        if (updated) current = updated;
      } else if (!hasActiveConference && current.meetActiveSeen) {
        // Conference was active and has now ended! Lock link & mark ended.
        await lockMeetSpace(current.meetSpaceName);
        const [updated] = await db
          .update(classSessions)
          .set({
            status: 'ended',
            endedAt: now,
            lastMeetCheckAt: now,
            updatedAt: now,
          })
          .where(eq(classSessions.id, current.id))
          .returning();
        if (updated) current = updated;
      } else {
        await db
          .update(classSessions)
          .set({ lastMeetCheckAt: now })
          .where(eq(classSessions.id, current.id));
      }
    }

    // Safety cap: auto-end 60 min past scheduled end
    if (current.status === 'live' && now.getTime() > effectiveEnd.getTime() + SIXTY_MIN_MS) {
      if (current.meetSpaceName) {
        await lockMeetSpace(current.meetSpaceName);
      }
      const [updated] = await db
        .update(classSessions)
        .set({ status: 'ended', endedAt: now, updatedAt: now })
        .where(eq(classSessions.id, current.id))
        .returning();
      if (updated) current = updated;
    }
  }

  return {
    sessionId: current.id,
    batchId: current.batchId,
    status: current.status,
    effectiveStartAt: effectiveStart.toISOString(),
    effectiveEndAt: effectiveEnd.toISOString(),
    meetUrl:
      current.status === 'starting' || current.status === 'live' ? current.meetUrl : null,
    startedAt: current.startedAt ? current.startedAt.toISOString() : null,
    endedAt: current.endedAt ? current.endedAt.toISOString() : null,
    isExtraClass: current.isExtraClass,
    cancelReason: current.cancelReason,
  };
}
