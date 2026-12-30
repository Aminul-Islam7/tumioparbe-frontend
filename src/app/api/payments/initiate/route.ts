import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { enrollments, paymentEvents, paymentItems, payments, students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import {
  calculateEnrollmentPricing,
  calculateMembershipPricing,
  calculateRenewalPricing,
} from '@/lib/payments/pricing';
import { createBkashPayment, isBkashConfigured } from '@/lib/payments/bkash';
import { fulfillPayment, generateReceiptNumber } from '@/lib/payments/fulfillment';
import { apiError, handleRouteError } from '@/lib/api/errors';

const initiateSchema = z.discriminatedUnion('purpose', [
  z.object({
    purpose: z.literal('course_enrollment'),
    studentId: z.string().uuid(),
    courseId: z.string().uuid(),
    batchId: z.string().uuid(),
    couponCode: z.string().optional(),
  }),
  z.object({
    purpose: z.literal('course_renewal'),
    enrollmentId: z.string().uuid(),
    couponCode: z.string().optional(),
  }),
  z.object({
    purpose: z.literal('membership'),
    planId: z.string().uuid(),
    studentId: z.string().uuid().optional(),
    couponCode: z.string().optional(),
  }),
  z.object({
    purpose: z.literal('custom_payment'),
    amount: z.coerce.number().min(1).max(500000),
    customNote: z.string().trim().min(2).max(300),
  }),
]);

export async function POST(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = initiateSchema.parse(body);
    const user = guard.session.user;

    let subtotal = 0;
    let discount = 0;
    let total = 0;
    let couponId: string | null = null;
    let intentPayload: Record<string, unknown> = {};
    let lineItems: Array<{
      itemType:
        | 'admission_fee'
        | 'tuition_allowance'
        | 'annual_platform_fee'
        | 'membership_fee'
        | 'event_fee'
        | 'custom_fee'
        | 'coupon_discount';
      label: string;
      labelBn: string;
      amount: number;
    }> = [];

    if (parsed.purpose === 'course_enrollment') {
      const [student] = await db
        .select()
        .from(students)
        .where(eq(students.id, parsed.studentId))
        .limit(1);
      if (!student || (student.parentId !== user.id && user.role !== 'admin')) {
        return apiError('Selected student not found.', 404);
      }

      const pricing = await calculateEnrollmentPricing({
        courseId: parsed.courseId,
        batchId: parsed.batchId,
        couponCode: parsed.couponCode,
      });
      subtotal = pricing.subtotal;
      discount = pricing.discount;
      total = pricing.total;
      couponId = pricing.couponId;
      lineItems = pricing.items;
      intentPayload = {
        studentId: parsed.studentId,
        courseId: parsed.courseId,
        batchId: parsed.batchId,
        allowanceDays: pricing.allowanceDays,
        annualFeeYear: pricing.annualFeeYear,
      };
    } else if (parsed.purpose === 'course_renewal') {
      const [enrRow] = await db
        .select({ parentId: students.parentId })
        .from(enrollments)
        .innerJoin(students, eq(enrollments.studentId, students.id))
        .where(eq(enrollments.id, parsed.enrollmentId))
        .limit(1);

      if (!enrRow || (enrRow.parentId !== user.id && user.role !== 'admin')) {
        return apiError('Enrollment not found.', 404);
      }

      const pricing = await calculateRenewalPricing({
        enrollmentId: parsed.enrollmentId,
        couponCode: parsed.couponCode,
      });
      subtotal = pricing.subtotal;
      discount = pricing.discount;
      total = pricing.total;
      couponId = pricing.couponId;
      lineItems = pricing.items;
      intentPayload = {
        enrollmentId: parsed.enrollmentId,
        allowanceDays: pricing.allowanceDays,
        annualFeeYear: pricing.annualFeeYear,
      };
    } else if (parsed.purpose === 'membership') {
      if (parsed.studentId) {
        const [student] = await db
          .select({ parentId: students.parentId })
          .from(students)
          .where(eq(students.id, parsed.studentId))
          .limit(1);
        if (!student || (student.parentId !== user.id && user.role !== 'admin')) {
          return apiError('Selected student not found.', 404);
        }
      }

      const pricing = await calculateMembershipPricing({
        planId: parsed.planId,
        couponCode: parsed.couponCode,
      });
      subtotal = pricing.subtotal;
      discount = pricing.discount;
      total = pricing.total;
      couponId = pricing.couponId;
      lineItems = pricing.items;
      intentPayload = {
        planId: parsed.planId,
        userId: user.id,
        studentId: parsed.studentId || null,
        allowanceDays: pricing.allowanceDays,
        annualFeeYear: pricing.annualFeeYear,
      };
    } else {
      subtotal = parsed.amount;
      total = parsed.amount;
      lineItems = [
        {
          itemType: 'custom_fee',
          label: parsed.customNote,
          labelBn: parsed.customNote,
          amount: parsed.amount,
        },
      ];
      intentPayload = { customNote: parsed.customNote };
    }

    const receiptNumber = generateReceiptNumber();

    const [payment] = await db
      .insert(payments)
      .values({
        receiptNumber,
        userId: user.id,
        payerName: user.name,
        payerPhone: user.phone,
        payerEmail: user.contactEmail,
        purpose: parsed.purpose,
        method: 'bkash',
        status: total === 0 ? 'completed' : 'initiated',
        subtotalAmount: subtotal.toFixed(2),
        discountAmount: discount.toFixed(2),
        totalAmount: total.toFixed(2),
        couponId,
        merchantInvoiceNumber: receiptNumber,
        payerReference: user.phone,
        intentPayload,
        customNote: parsed.purpose === 'custom_payment' ? parsed.customNote : null,
      })
      .returning();

    if (lineItems.length > 0) {
      await db.insert(paymentItems).values(
        lineItems.map((i) => ({
          paymentId: payment.id,
          itemType: i.itemType,
          label: i.label,
          labelBn: i.labelBn,
          amount: i.amount.toFixed(2),
        }))
      );
    }

    if (total === 0) {
      await fulfillPayment(payment.id, user.id);
      return NextResponse.json({
        success: true,
        freeCheckout: true,
        paymentId: payment.id,
        receiptNumber: payment.receiptNumber,
        redirectUrl: `/payment/success?receipt=${encodeURIComponent(payment.receiptNumber)}`,
      });
    }

    if (!isBkashConfigured()) {
      return apiError(
        'Online bKash checkout is not yet configured on this server. Please contact support on WhatsApp (+880 1841-257770).',
        503
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    const callbackURL = `${appUrl}/api/payments/bkash/callback`;

    const bkashRes = await createBkashPayment({
      amount: total,
      merchantInvoiceNumber: receiptNumber,
      payerReference: user.phone,
      callbackURL,
    });

    await db
      .update(payments)
      .set({
        bkashPaymentId: bkashRes.paymentID,
        bkashCreateTime: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    await db.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'bkash_create',
      payload: bkashRes as unknown as Record<string, unknown>,
    });

    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      bkashURL: bkashRes.bkashURL,
    });
  } catch (err) {
    return handleRouteError(err, 'Could not start payment. Please try again.');
  }
}
