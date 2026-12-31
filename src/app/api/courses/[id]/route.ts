import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { batches, courses, enrollments } from '@/db/schema';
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
    if (data.featuredCouponId !== undefined) updateValues.featuredCouponId = data.featuredCouponId || null;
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

  try {
    const { id } = await context.params;
    const [existing] = await db
      .select({ id: courses.id, name: courses.name })
      .from(courses)
      .where(eq(courses.id, id))
      .limit(1);
    if (!existing) return apiError('Course not found.', 404);

    const [[batchRow], [enrollRow]] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(batches)
        .where(eq(batches.courseId, id)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(enrollments)
        .where(eq(enrollments.courseId, id)),
    ]);

    const batchCount = batchRow?.count ?? 0;
    const enrollmentCount = enrollRow?.count ?? 0;

    if (batchCount > 0 || enrollmentCount > 0) {
      const parts: string[] = [];
      if (batchCount > 0) parts.push(`${batchCount} batch${batchCount === 1 ? '' : 'es'}`);
      if (enrollmentCount > 0) {
        parts.push(`${enrollmentCount} student enrollment${enrollmentCount === 1 ? '' : 's'}`);
      }
      return apiError(
        `Cannot delete "${existing.name}" because it has ${parts.join(' and ')}. Remove or move them first, or hide the course instead.`,
        409
      );
    }

    await db.delete(courses).where(eq(courses.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not delete course.');
  }
}
