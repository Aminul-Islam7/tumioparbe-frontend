import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  calculateEnrollmentPricing,
  calculateMembershipPricing,
  calculateRenewalPricing,
} from '@/lib/payments/pricing';
import { handleRouteError } from '@/lib/api/errors';

const previewSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('enrollment'),
    courseId: z.string().uuid(),
    batchId: z.string().uuid(),
    couponCode: z.string().optional(),
  }),
  z.object({
    mode: z.literal('renewal'),
    enrollmentId: z.string().uuid(),
    couponCode: z.string().optional(),
  }),
  z.object({
    mode: z.literal('membership'),
    planId: z.string().uuid(),
    couponCode: z.string().optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = previewSchema.parse(body);

    const breakdown =
      parsed.mode === 'enrollment'
        ? await calculateEnrollmentPricing(parsed)
        : parsed.mode === 'renewal'
          ? await calculateRenewalPricing(parsed)
          : await calculateMembershipPricing(parsed);

    return NextResponse.json({
      breakdown,
      couponApplied: Boolean(breakdown.couponCode),
    });
  } catch (err) {
    return handleRouteError(err, 'Could not calculate pricing.');
  }
}
