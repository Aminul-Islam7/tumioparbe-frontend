import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batchSchedules, batches, courses } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { batchSchema } from '@/lib/validators/academy';
import { handleRouteError } from '@/lib/api/errors';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const courseId = url.searchParams.get('courseId');

  const rows = courseId
    ? await db
        .select({
          batch: batches,
          courseName: courses.name,
          courseNameBn: courses.nameBn,
        })
        .from(batches)
        .innerJoin(courses, eq(batches.courseId, courses.id))
        .where(eq(batches.courseId, courseId))
        .orderBy(desc(batches.createdAt))
    : await db
        .select({
          batch: batches,
          courseName: courses.name,
          courseNameBn: courses.nameBn,
        })
        .from(batches)
        .innerJoin(courses, eq(batches.courseId, courses.id))
        .orderBy(desc(batches.createdAt));

  const schedules = await db.select().from(batchSchedules);

  return NextResponse.json({
    batches: rows.map((r) => ({
      ...r.batch,
      courseName: r.courseName,
      courseNameBn: r.courseNameBn,
      schedules: schedules.filter((s) => s.batchId === r.batch.id),
    })),
  });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = batchSchema.parse(body);

    const [created] = await db
      .insert(batches)
      .values({
        courseId: data.courseId,
        name: data.name,
        timingDisplay: data.timingDisplay || '',
        whatsappGroupLink: data.whatsappGroupLink || null,
        fallbackClassLink: data.fallbackClassLink || null,
        tuitionFeeOverride:
          data.tuitionFeeOverride !== null && data.tuitionFeeOverride !== undefined
            ? data.tuitionFeeOverride.toFixed(2)
            : null,
        allowanceDaysOverride: data.allowanceDaysOverride ?? null,
        annualFeeEnabledOverride: data.annualFeeEnabledOverride ?? null,
        annualFeeAmountOverride:
          data.annualFeeAmountOverride !== null && data.annualFeeAmountOverride !== undefined
            ? data.annualFeeAmountOverride.toFixed(2)
            : null,
        isVisible: data.isVisible,
      })
      .returning();

    if (data.schedules && data.schedules.length > 0) {
      await db.insert(batchSchedules).values(
        data.schedules.map((s) => ({
          batchId: created.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: true,
        }))
      );
    }

    return NextResponse.json({ batch: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not create batch.');
  }
}
