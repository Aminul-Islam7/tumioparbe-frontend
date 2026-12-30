import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  eventTickets,
  formFields,
  formSubmissions,
  forms,
  paymentItems,
  payments,
} from '@/db/schema';
import { getCurrentSession } from '@/lib/auth/session';
import { createBkashPayment, isBkashConfigured } from '@/lib/payments/bkash';
import { generateReceiptNumber, generateTicketCode } from '@/lib/payments/fulfillment';
import { apiError, handleRouteError } from '@/lib/api/errors';

const submitSchema = z.object({
  respondentName: z.string().trim().min(2).max(120),
  respondentPhone: z.string().trim().min(10).max(20),
  respondentEmail: z.string().trim().email().optional().or(z.literal('')),
  answers: z.record(z.string(), z.unknown()),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const [form] = await db.select().from(forms).where(eq(forms.slug, slug)).limit(1);
  if (!form || !form.isActive) return apiError('Form not found.', 404);

  const fields = await db
    .select()
    .from(formFields)
    .where(eq(formFields.formId, form.id))
    .orderBy(asc(formFields.sortOrder));

  return NextResponse.json({ form, fields });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const [form] = await db.select().from(forms).where(eq(forms.slug, slug)).limit(1);
    if (!form || !form.isActive) return apiError('Form not found.', 404);

    const session = await getCurrentSession();
    if (form.authMode === 'required' && !session) {
      return apiError('Please sign in to submit this form.', 401);
    }

    const body = await req.json();
    const data = submitSchema.parse(body);

    const isFree = !form.isPaid || Number(form.feeAmount) <= 0;

    const [submission] = await db
      .insert(formSubmissions)
      .values({
        formId: form.id,
        userId: session?.user.id ?? null,
        status: isFree ? 'confirmed' : 'pending_payment',
        answers: {
          ...data.answers,
          _respondentName: data.respondentName,
          _respondentPhone: data.respondentPhone,
          _respondentEmail: data.respondentEmail || null,
        },
      })
      .returning();

    if (isFree) {
      let ticketCode: string | null = null;
      if (form.ticketingEnabled) {
        ticketCode = generateTicketCode();
        await db.insert(eventTickets).values({
          submissionId: submission.id,
          formId: form.id,
          ticketCode,
          attendeeName: data.respondentName,
          attendeePhone: data.respondentPhone,
          attendeeEmail: data.respondentEmail || null,
        });
      }

      return NextResponse.json(
        {
          success: true,
          submissionId: submission.id,
          ticketCode,
          ticketUrl: ticketCode ? `/tickets/${ticketCode}` : null,
        },
        { status: 201 }
      );
    }

    if (!isBkashConfigured()) {
      return apiError(
        'Online bKash payment is not configured yet. Please contact WhatsApp +880 1841-257770.',
        503
      );
    }

    const fee = Number(form.feeAmount);
    const receiptNumber = generateReceiptNumber();

    const [payment] = await db
      .insert(payments)
      .values({
        receiptNumber,
        userId: session?.user.id ?? null,
        payerName: data.respondentName,
        payerPhone: data.respondentPhone,
        payerEmail: data.respondentEmail || null,
        purpose: 'form_submission',
        method: 'bkash',
        status: 'initiated',
        subtotalAmount: fee.toFixed(2),
        discountAmount: '0.00',
        totalAmount: fee.toFixed(2),
        merchantInvoiceNumber: receiptNumber,
        payerReference: data.respondentPhone,
        intentPayload: {
          submissionId: submission.id,
          formId: form.id,
          isTicketed: form.ticketingEnabled,
        },
      })
      .returning();

    await db.insert(paymentItems).values({
      paymentId: payment.id,
      itemType: 'event_fee',
      label: form.title,
      labelBn: form.titleBn || form.title,
      amount: fee.toFixed(2),
    });

    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    const bkashRes = await createBkashPayment({
      amount: fee,
      merchantInvoiceNumber: receiptNumber,
      payerReference: data.respondentPhone,
      callbackURL: `${origin}/api/payments/bkash/callback`,
    });

    await db
      .update(payments)
      .set({ bkashPaymentId: bkashRes.paymentID, bkashCreateTime: new Date() })
      .where(eq(payments.id, payment.id));

    return NextResponse.json({
      success: true,
      submissionId: submission.id,
      bkashURL: bkashRes.bkashURL,
    });
  } catch (err) {
    return handleRouteError(err, 'Could not submit form.');
  }
}
