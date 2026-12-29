import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { membershipPlans, membershipSubscriptions } from '@/db/schema';
import { requireAdmin, requireUser } from '@/lib/auth/rbac';
import { handleRouteError } from '@/lib/api/errors';

const planSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(150),
  nameBn: z.string().trim().max(150).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  descriptionBn: z.string().trim().max(2000).optional().or(z.literal('')),
  fee: z.coerce.number().min(0),
  allowanceDays: z.coerce.number().int().min(1).max(365),
  annualFeeEnabled: z.boolean().default(false),
  annualFeeAmount: z.coerce.number().min(0).default(0),
  benefits: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const plans = await db
    .select()
    .from(membershipPlans)
    .where(eq(membershipPlans.isActive, true))
    .orderBy(desc(membershipPlans.createdAt));

  const guard = await requireUser();
  const subscriptions = guard.ok
    ? await db
        .select()
        .from(membershipSubscriptions)
        .where(eq(membershipSubscriptions.userId, guard.session.user.id))
    : [];

  return NextResponse.json({ plans, subscriptions });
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
        description: data.description || '',
        descriptionBn: data.descriptionBn || null,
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
