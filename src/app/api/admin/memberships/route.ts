import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { membershipPlans, membershipSubscriptions, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { apiError, handleRouteError } from '@/lib/api/errors';

const planSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  nameBn: z.string().trim().max(120).optional().or(z.literal('')),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  fee: z.coerce.number().min(0),
  allowanceDays: z.coerce.number().int().min(1).max(3650).default(30),
  annualFeeEnabled: z.boolean().default(false),
  annualFeeAmount: z.coerce.number().min(0).default(0),
  benefits: z.array(z.string().trim().min(1)).default([]),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const [plans, subs] = await Promise.all([
    db.select().from(membershipPlans).orderBy(desc(membershipPlans.createdAt)),
    db
      .select({
        id: membershipSubscriptions.id,
        planId: membershipSubscriptions.planId,
        userName: users.name,
        userPhone: users.phone,
        accessEndsAt: membershipSubscriptions.accessEndsAt,
        isActive: membershipSubscriptions.isActive,
      })
      .from(membershipSubscriptions)
      .innerJoin(users, eq(membershipSubscriptions.userId, users.id))
      .orderBy(desc(membershipSubscriptions.createdAt)),
  ]);

  return NextResponse.json({ plans, subscriptions: subs });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = planSchema.parse(body);

    const [created] = await db
      .insert(membershipPlans)
      .values({
        slug: data.slug,
        name: data.name,
        nameBn: data.nameBn || null,
        description: data.description || null,
        fee: data.fee.toFixed(2),
        allowanceDays: data.allowanceDays,
        annualFeeEnabled: data.annualFeeEnabled,
        annualFeeAmount: data.annualFeeAmount.toFixed(2),
        benefits: data.benefits,
        isActive: data.isActive,
      })
      .returning();

    return NextResponse.json({ plan: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not create membership plan.');
  }
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { id, isActive } = z.object({ id: z.string().uuid(), isActive: z.boolean() }).parse(body);
    const [updated] = await db
      .update(membershipPlans)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(membershipPlans.id, id))
      .returning();
    if (!updated) return apiError('Plan not found.', 404);
    return NextResponse.json({ plan: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update plan.');
  }
}
