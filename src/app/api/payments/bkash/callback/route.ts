import { NextResponse } from 'next/server';
import { and, eq, ne } from 'drizzle-orm';
import { db } from '@/db';
import { paymentEvents, payments } from '@/db/schema';
import { executeBkashPayment } from '@/lib/payments/bkash';
import { fulfillPayment } from '@/lib/payments/fulfillment';
import { recoverBkashPayment } from '@/lib/payments/recovery';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const paymentID = url.searchParams.get('paymentID');
  const status = url.searchParams.get('status');
  const origin = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  if (!paymentID) {
    return NextResponse.redirect(`${origin}/payment/failure?reason=missing_id`);
  }

  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.bkashPaymentId, paymentID))
    .limit(1);

  if (!payment) {
    return NextResponse.redirect(`${origin}/payment/failure?reason=not_found`);
  }

  // Idempotency guard: never let a replayed cancel/failure callback overwrite a completed payment
  if (payment.status === 'completed') {
    return NextResponse.redirect(
      `${origin}/payment/success?receipt=${encodeURIComponent(payment.receiptNumber)}`
    );
  }

  if (status === 'cancel') {
    await db
      .update(payments)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(payments.id, payment.id), ne(payments.status, 'completed')));
    await db.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'bkash_callback_cancel',
      payload: { paymentID, status },
    });
    return NextResponse.redirect(
      `${origin}/payment/cancel?receipt=${encodeURIComponent(payment.receiptNumber)}`
    );
  }

  if (status === 'failure') {
    await db
      .update(payments)
      .set({ status: 'failed', updatedAt: new Date() })
      .where(and(eq(payments.id, payment.id), ne(payments.status, 'completed')));
    await db.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'bkash_callback_failure',
      payload: { paymentID, status },
    });
    return NextResponse.redirect(
      `${origin}/payment/failure?receipt=${encodeURIComponent(payment.receiptNumber)}`
    );
  }

  try {
    const execRes = await executeBkashPayment(paymentID);
    await db.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'bkash_execute',
      payload: execRes,
    });

    if (execRes.transactionStatus === 'Completed' && execRes.trxID) {
      await db
        .update(payments)
        .set({
          bkashTrxId: execRes.trxID,
          bkashExecuteTime: new Date(),
          status: 'completed',
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      await fulfillPayment(payment.id, payment.userId);
      return NextResponse.redirect(
        `${origin}/payment/success?receipt=${encodeURIComponent(payment.receiptNumber)}`
      );
    }

    const rec = await recoverBkashPayment(payment.id, payment.userId);
    if (rec.status === 'recovered' || rec.status === 'already_completed') {
      return NextResponse.redirect(
        `${origin}/payment/success?receipt=${encodeURIComponent(payment.receiptNumber)}`
      );
    }

    await db
      .update(payments)
      .set({ status: 'failed', updatedAt: new Date() })
      .where(and(eq(payments.id, payment.id), ne(payments.status, 'completed')));

    return NextResponse.redirect(
      `${origin}/payment/failure?receipt=${encodeURIComponent(payment.receiptNumber)}`
    );
  } catch (err) {
    console.error('[bkash-callback] execute error:', err);
    return NextResponse.redirect(
      `${origin}/payment/failure?receipt=${encodeURIComponent(payment.receiptNumber)}`
    );
  }
}
