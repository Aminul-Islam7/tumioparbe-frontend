import { and, eq, lt } from 'drizzle-orm';
import { db } from '@/db';
import { paymentEvents, payments } from '@/db/schema';
import { executeBkashPayment, queryBkashPaymentStatus } from './bkash';
import { fulfillPayment } from './fulfillment';

export interface RecoveryResult {
  paymentId: string;
  receiptNumber: string;
  status: 'recovered' | 'already_completed' | 'still_pending' | 'failed';
  message: string;
}

/**
 * Port of Django PaymentRecoveryService:
 * Queries bKash payment status, attempts execute if needed, and fulfills idempotently.
 */
export async function recoverBkashPayment(
  paymentId: string,
  actorUserId?: string | null
): Promise<RecoveryResult> {
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);

  if (!payment) {
    return {
      paymentId,
      receiptNumber: '',
      status: 'failed',
      message: 'Payment not found.',
    };
  }

  if (payment.status === 'completed' && payment.fulfilledAt) {
    return {
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      status: 'already_completed',
      message: 'Payment is already completed and fulfilled.',
    };
  }

  if (!payment.bkashPaymentId) {
    return {
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      status: 'failed',
      message: 'No bKash payment ID associated with this record.',
    };
  }

  try {
    const statusRes = await queryBkashPaymentStatus(payment.bkashPaymentId);

    await db.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'recovery_status_query',
      payload: statusRes,
    });

    if (statusRes.transactionStatus === 'Completed' && statusRes.trxID) {
      await db
        .update(payments)
        .set({
          bkashTrxId: statusRes.trxID,
          bkashExecuteTime: new Date(),
          status: 'completed',
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      await fulfillPayment(payment.id, actorUserId);
      return {
        paymentId: payment.id,
        receiptNumber: payment.receiptNumber,
        status: 'recovered',
        message: 'Payment verified as Completed on bKash and fulfilled.',
      };
    }

    if (statusRes.transactionStatus === 'Initiated') {
      const execRes = await executeBkashPayment(payment.bkashPaymentId);
      await db.insert(paymentEvents).values({
        paymentId: payment.id,
        eventType: 'recovery_execute',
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

        await fulfillPayment(payment.id, actorUserId);
        return {
          paymentId: payment.id,
          receiptNumber: payment.receiptNumber,
          status: 'recovered',
          message: 'Payment executed and fulfilled during recovery.',
        };
      }
    }

    return {
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      status: 'still_pending',
      message: `bKash status: ${statusRes.transactionStatus || statusRes.statusMessage || 'Pending'}`,
    };
  } catch (err) {
    console.error('[payment-recovery] error:', err);
    return {
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      status: 'failed',
      message: 'Could not reach bKash to verify payment status.',
    };
  }
}

export async function reconcileStaleBkashPayments(actorUserId?: string | null) {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const stale = await db
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.method, 'bkash'),
        eq(payments.status, 'initiated'),
        lt(payments.createdAt, tenMinutesAgo)
      )
    )
    .limit(20);

  const results: RecoveryResult[] = [];
  for (const row of stale) {
    results.push(await recoverBkashPayment(row.id, actorUserId));
  }
  return results;
}
