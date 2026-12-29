import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { coupons } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { couponSchema } from '@/lib/validators/academy';
import { apiError, handleRouteError } from '@/lib/api/errors';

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
        courseId: data.courseId || null,
        membershipPlanId: data.membershipPlanId || null,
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

export async function DELETE(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) return apiError('Coupon ID required.', 400);

  await db.delete(coupons).where(eq(coupons.id, id));
  return NextResponse.json({ success: true });
}
