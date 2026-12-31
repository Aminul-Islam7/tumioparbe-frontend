import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { coupons } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { couponSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

const toggleSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
});

const updateCouponSchema = couponSchema.extend({
  id: z.string().uuid(),
});

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const list = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  return NextResponse.json({ coupons: list });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = couponSchema.parse(body);

    const [created] = await db
      .insert(coupons)
      .values({
        code: data.code,
        description: data.description || '',
        offerMessage: data.offerMessage || '',
        offerMessageBn: data.offerMessageBn || null,
        scopeType: data.scopeType,
        courseId: data.scopeType === 'course' ? data.courseId || null : null,
        membershipPlanId: data.scopeType === 'membership' ? data.membershipPlanId || null : null,
        isPublic: data.isPublic,
        admissionFeeDiscount: data.admissionFeeDiscount.toFixed(2),
        tuitionFeeDiscount: data.tuitionFeeDiscount.toFixed(2),
        firstCycleDiscount: data.firstCycleDiscount.toFixed(2),
        annualFeeDiscount: data.annualFeeDiscount.toFixed(2),
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive,
      })
      .returning();

    return NextResponse.json({ coupon: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not create coupon.');
  }
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();

    // Quick active/inactive toggle
    if (
      body &&
      typeof body === 'object' &&
      'id' in body &&
      'isActive' in body &&
      Object.keys(body).length === 2
    ) {
      const { id, isActive } = toggleSchema.parse(body);
      const [updated] = await db
        .update(coupons)
        .set({ isActive })
        .where(eq(coupons.id, id))
        .returning();
      if (!updated) return apiError('Coupon not found.', 404);
      return NextResponse.json({ coupon: updated });
    }

    // Full edit
    const data = updateCouponSchema.parse(body);
    const [updated] = await db
      .update(coupons)
      .set({
        code: data.code,
        description: data.description || '',
        offerMessage: data.offerMessage || '',
        offerMessageBn: data.offerMessageBn || null,
        scopeType: data.scopeType,
        courseId: data.scopeType === 'course' ? data.courseId || null : null,
        membershipPlanId: data.scopeType === 'membership' ? data.membershipPlanId || null : null,
        isPublic: data.isPublic,
        admissionFeeDiscount: data.admissionFeeDiscount.toFixed(2),
        tuitionFeeDiscount: data.tuitionFeeDiscount.toFixed(2),
        firstCycleDiscount: data.firstCycleDiscount.toFixed(2),
        annualFeeDiscount: data.annualFeeDiscount.toFixed(2),
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive,
      })
      .where(eq(coupons.id, data.id))
      .returning();

    if (!updated) return apiError('Coupon not found.', 404);
    return NextResponse.json({ coupon: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update coupon.');
  }
}

export async function DELETE(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return apiError('Coupon ID required.', 400);

    const deleted = await db
      .delete(coupons)
      .where(eq(coupons.id, id))
      .returning({ id: coupons.id });
    if (deleted.length === 0) return apiError('Coupon not found.', 404);
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not delete coupon.');
  }
}
