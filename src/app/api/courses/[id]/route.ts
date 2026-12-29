import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { batches, courses } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { courseSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [course] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  if (!course) return apiError('Course not found.', 404);

  const courseBatches = await db.select().from(batches).where(eq(batches.courseId, id));
  return NextResponse.json({ course: { ...course, batches: courseBatches } });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const data = courseSchema.partial().parse(body);

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.slug !== undefined) updateValues.slug = data.slug;
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.nameBn !== undefined) updateValues.nameBn = data.nameBn || null;
    if (data.description !== undefined) updateValues.description = data.description;
    if (data.descriptionBn !== undefined) updateValues.descriptionBn = data.descriptionBn || null;
    if (data.admissionFee !== undefined) updateValues.admissionFee = data.admissionFee.toFixed(2);
    if (data.tuitionFee !== undefined) updateValues.tuitionFee = data.tuitionFee.toFixed(2);
    if (data.allowanceDays !== undefined) updateValues.allowanceDays = data.allowanceDays;
    if (data.annualFeeEnabled !== undefined) updateValues.annualFeeEnabled = data.annualFeeEnabled;
    if (data.annualFeeAmount !== undefined) updateValues.annualFeeAmount = data.annualFeeAmount.toFixed(2);
    if (data.audienceType !== undefined) updateValues.audienceType = data.audienceType;
    if (data.isActive !== undefined) updateValues.isActive = data.isActive;

    const [updated] = await db
      .update(courses)
      .set(updateValues)
      .where(eq(courses.id, id))
      .returning();

    if (!updated) return apiError('Course not found.', 404);
    return NextResponse.json({ course: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update course.');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const deleted = await db.delete(courses).where(eq(courses.id, id)).returning({ id: courses.id });
  if (deleted.length === 0) return apiError('Course not found.', 404);
  return NextResponse.json({ success: true });
}
