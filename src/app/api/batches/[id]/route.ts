import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { batchSchedules, batches } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { batchSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = batchSchema.partial().parse(body);

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.timingDisplay !== undefined) updateValues.timingDisplay = data.timingDisplay;
    if (data.whatsappGroupLink !== undefined) updateValues.whatsappGroupLink = data.whatsappGroupLink || null;
    if (data.fallbackClassLink !== undefined) updateValues.fallbackClassLink = data.fallbackClassLink || null;
    if (data.tuitionFeeOverride !== undefined) {
      updateValues.tuitionFeeOverride =
        data.tuitionFeeOverride !== null ? data.tuitionFeeOverride.toFixed(2) : null;
    }
    if (data.allowanceDaysOverride !== undefined) {
      updateValues.allowanceDaysOverride = data.allowanceDaysOverride;
    }
    if (data.annualFeeEnabledOverride !== undefined) {
      updateValues.annualFeeEnabledOverride = data.annualFeeEnabledOverride;
    }
    if (data.annualFeeAmountOverride !== undefined) {
      updateValues.annualFeeAmountOverride =
        data.annualFeeAmountOverride !== null ? data.annualFeeAmountOverride.toFixed(2) : null;
    }
    if (data.isVisible !== undefined) updateValues.isVisible = data.isVisible;

    const [updated] = await db
      .update(batches)
      .set(updateValues)
      .where(eq(batches.id, id))
      .returning();

    if (!updated) return apiError('Batch not found.', 404);

    if (data.schedules !== undefined) {
      await db.delete(batchSchedules).where(eq(batchSchedules.batchId, id));
      if (data.schedules.length > 0) {
        await db.insert(batchSchedules).values(
          data.schedules.map((s) => ({
            batchId: id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: true,
          }))
        );
      }
    }

    return NextResponse.json({ batch: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update batch.');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const deleted = await db.delete(batches).where(eq(batches.id, id)).returning({ id: batches.id });
  if (deleted.length === 0) return apiError('Batch not found.', 404);
  return NextResponse.json({ success: true });
}
