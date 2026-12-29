import crypto from 'crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  accessGrants,
  enrollments,
  eventTickets,
  formSubmissions,
  membershipSubscriptions,
  paymentEvents,
  payments,
} from '@/db/schema';
import { sendTransactionalEmail } from '@/lib/email/resend';
import { sendSms } from '@/lib/sms/greenweb';
import { logActivity } from '@/lib/activity';

const DAY_MS = 24 * 60 * 60 * 1000;

export function generateReceiptNumber(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TP-${y}${m}${d}-${rand}`;
}

export function generateTicketCode(): string {
  return `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Idempotent fulfillment for any completed payment (bKash or Manual).
 */
export async function fulfillPayment(
  paymentId: string,
  actorUserId?: string | null
): Promise<{ fulfilled: boolean; alreadyFulfilled?: boolean }> {
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);

  if (!payment) throw new Error('Payment record not found.');
  if (payment.fulfilledAt) {
    return { fulfilled: true, alreadyFulfilled: true };
  }

  const now = new Date();
  const payload = payment.intentPayload as Record<string, unknown>;

  if (payment.purpose === 'course_enrollment') {
    const studentId = String(payload.studentId || '');
    const courseId = String(payload.courseId || '');
    const batchId = String(payload.batchId || '');
    const allowanceDays = Number(payload.allowanceDays) || 30;
    const annualFeeYear = payload.annualFeeYear ? Number(payload.annualFeeYear) : null;

    if (studentId && courseId && batchId) {
      const accessEndsAt = new Date(now.getTime() + allowanceDays * DAY_MS);

      const [existing] = await db
        .select()
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.courseId, courseId),
            eq(enrollments.isActive, true)
          )
        )
        .limit(1);

      let enrollmentId: string;
      if (existing) {
        // Stack on existing if somehow already active
        const base = existing.accessEndsAt > now ? existing.accessEndsAt : now;
        const newEndsAt = new Date(base.getTime() + allowanceDays * DAY_MS);
        await db
          .update(enrollments)
          .set({
            batchId,
            accessEndsAt: newEndsAt,
            annualFeePaidYear: annualFeeYear ?? existing.annualFeePaidYear,
            emergencyUsedForCycle: false,
            emergencyEndsAt: null,
            pendingDeductionDays: 0,
            updatedAt: now,
          })
          .where(eq(enrollments.id, existing.id));
        enrollmentId = existing.id;

        await db.insert(accessGrants).values({
          targetType: 'enrollment',
          enrollmentId,
          grantType: 'renewal_paid',
          nominalDays: allowanceDays,
          deductedDays: 0,
          netDaysAdded: allowanceDays,
          previousEndsAt: existing.accessEndsAt,
          newEndsAt,
          paymentId: payment.id,
          grantedByUserId: actorUserId ?? payment.userId,
          note: `Receipt ${payment.receiptNumber}`,
        });
      } else {
        const [created] = await db
          .insert(enrollments)
          .values({
            studentId,
            courseId,
            batchId,
            accessEndsAt,
            annualFeePaidYear: annualFeeYear,
            isActive: true,
          })
          .returning({ id: enrollments.id });
        enrollmentId = created.id;

        await db.insert(accessGrants).values({
          targetType: 'enrollment',
          enrollmentId,
          grantType: 'initial_paid',
          nominalDays: allowanceDays,
          deductedDays: 0,
          netDaysAdded: allowanceDays,
          previousEndsAt: null,
          newEndsAt: accessEndsAt,
          paymentId: payment.id,
          grantedByUserId: actorUserId ?? payment.userId,
          note: `Initial enrollment (${payment.receiptNumber})`,
        });
      }

      void sendSms({
        to: payment.payerPhone,
        templateKey: 'enrollment_confirmed',
        variables: {
          name: payment.payerName,
          receipt: payment.receiptNumber,
          amount: payment.totalAmount,
          days: allowanceDays,
        },
      });
    }
  } else if (payment.purpose === 'course_renewal') {
    const enrollmentId = String(payload.enrollmentId || '');
    const allowanceDays = Number(payload.allowanceDays) || 30;
    const annualFeeYear = payload.annualFeeYear ? Number(payload.annualFeeYear) : null;

    if (enrollmentId) {
      const [enrollment] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.id, enrollmentId))
        .limit(1);

      if (enrollment) {
        const deductedDays = Math.max(0, enrollment.pendingDeductionDays || 0);
        const netDays = Math.max(1, allowanceDays - deductedDays);

        // Decision 1A: Early renewal stacks onto accessEndsAt; late renewal starts from now
        const base =
          enrollment.accessEndsAt.getTime() > now.getTime() ? enrollment.accessEndsAt : now;
        const newEndsAt = new Date(base.getTime() + netDays * DAY_MS);

        await db
          .update(enrollments)
          .set({
            accessEndsAt: newEndsAt,
            pendingDeductionDays: 0,
            emergencyUsedForCycle: false,
            emergencyEndsAt: null,
            annualFeePaidYear: annualFeeYear ?? enrollment.annualFeePaidYear,
            updatedAt: now,
          })
          .where(eq(enrollments.id, enrollment.id));

        await db.insert(accessGrants).values({
          targetType: 'enrollment',
          enrollmentId: enrollment.id,
          grantType: 'renewal_paid',
          nominalDays: allowanceDays,
          deductedDays,
          netDaysAdded: netDays,
          previousEndsAt: enrollment.accessEndsAt,
          newEndsAt,
          paymentId: payment.id,
          grantedByUserId: actorUserId ?? payment.userId,
          note: `Renewal (${payment.receiptNumber})`,
        });

        void sendSms({
          to: payment.payerPhone,
          templateKey: 'payment_confirmed',
          variables: {
            name: payment.payerName,
            receipt: payment.receiptNumber,
            amount: payment.totalAmount,
            days: netDays,
          },
        });
      }
    }
  } else if (payment.purpose === 'membership') {
    const planId = String(payload.planId || '');
    const userId = payment.userId || String(payload.userId || '');
    const studentId = payload.studentId ? String(payload.studentId) : null;
    const allowanceDays = Number(payload.allowanceDays) || 30;
    const annualFeeYear = payload.annualFeeYear ? Number(payload.annualFeeYear) : null;

    if (planId && userId) {
      const [existing] = await db
        .select()
        .from(membershipSubscriptions)
        .where(
          and(
            eq(membershipSubscriptions.userId, userId),
            eq(membershipSubscriptions.planId, planId),
            eq(membershipSubscriptions.isActive, true)
          )
        )
        .limit(1);

      if (existing) {
        const base = existing.accessEndsAt > now ? existing.accessEndsAt : now;
        const newEndsAt = new Date(base.getTime() + allowanceDays * DAY_MS);
        await db
          .update(membershipSubscriptions)
          .set({
            accessEndsAt: newEndsAt,
            annualFeePaidYear: annualFeeYear ?? existing.annualFeePaidYear,
            updatedAt: now,
          })
          .where(eq(membershipSubscriptions.id, existing.id));

        await db.insert(accessGrants).values({
          targetType: 'membership',
          membershipSubId: existing.id,
          grantType: 'renewal_paid',
          nominalDays: allowanceDays,
          deductedDays: 0,
          netDaysAdded: allowanceDays,
          previousEndsAt: existing.accessEndsAt,
          newEndsAt,
          paymentId: payment.id,
          grantedByUserId: actorUserId ?? userId,
        });
      } else {
        const accessEndsAt = new Date(now.getTime() + allowanceDays * DAY_MS);
        const [created] = await db
          .insert(membershipSubscriptions)
          .values({
            userId,
            studentId,
            planId,
            accessEndsAt,
            annualFeePaidYear: annualFeeYear,
            isActive: true,
          })
          .returning({ id: membershipSubscriptions.id });

        await db.insert(accessGrants).values({
          targetType: 'membership',
          membershipSubId: created.id,
          grantType: 'initial_paid',
          nominalDays: allowanceDays,
          deductedDays: 0,
          netDaysAdded: allowanceDays,
          previousEndsAt: null,
          newEndsAt: accessEndsAt,
          paymentId: payment.id,
          grantedByUserId: actorUserId ?? userId,
        });
      }
    }
  } else if (payment.purpose === 'form_submission') {
    const submissionId = String(payload.submissionId || '');
    const isTicketed = Boolean(payload.isTicketed);
    if (submissionId) {
      const formId = String(payload.formId || '');
      const ticketCode = isTicketed ? generateTicketCode() : null;
      await db
        .update(formSubmissions)
        .set({
          status: 'confirmed',
          paymentId: payment.id,
        })
        .where(eq(formSubmissions.id, submissionId));
      if (ticketCode && formId) {
        await db
          .insert(eventTickets)
          .values({
            submissionId,
            formId,
            ticketCode,
            attendeeName: payment.payerName,
            attendeePhone: payment.payerPhone,
            attendeeEmail: payment.payerEmail,
          })
          .onConflictDoNothing();
      }

      if (payment.payerEmail && ticketCode) {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tumioparbe.com';
        void sendTransactionalEmail({
          to: payment.payerEmail,
          emailType: 'event_ticket',
          heading: 'Your Event Ticket is Confirmed!',
          bodyHtml: `<p>Thank you, <strong>${payment.payerName}</strong>! Your registration payment of <strong>৳${payment.totalAmount}</strong> is confirmed.</p><p>Ticket Code: <strong>${ticketCode}</strong></p>`,
          ctaLabel: 'View Ticket',
          ctaUrl: `${appUrl}/tickets/${ticketCode}`,
        });
      }
    }
  }

  await db
    .update(payments)
    .set({
      status: 'completed',
      fulfilledAt: now,
      updatedAt: now,
    })
    .where(eq(payments.id, payment.id));

  await db.insert(paymentEvents).values({
    paymentId: payment.id,
    eventType: 'fulfilled',
    payload: { purpose: payment.purpose, fulfilledAt: now.toISOString() },
  });

  if (payment.payerEmail) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tumioparbe.com';
    void sendTransactionalEmail({
      to: payment.payerEmail,
      emailType: 'payment_receipt',
      heading: `Payment Receipt #${payment.receiptNumber}`,
      bodyHtml: `<p>Dear <strong>${payment.payerName}</strong>,</p><p>We have received your payment of <strong>৳${payment.totalAmount}</strong> (Receipt: <strong>${payment.receiptNumber}</strong>).</p><p>You can download or print your formal receipt anytime from your dashboard.</p>`,
      ctaLabel: 'View Payments',
      ctaUrl: `${appUrl}/dashboard/payments`,
    });
  }

  await logActivity({
    actorUserId: actorUserId ?? payment.userId,
    actionType: 'payment.fulfilled',
    severity: 'standard',
    entityType: 'payment',
    entityId: payment.id,
    metadata: {
      receiptNumber: payment.receiptNumber,
      purpose: payment.purpose,
      totalAmount: payment.totalAmount,
      method: payment.method,
    },
  });

  return { fulfilled: true };
}
