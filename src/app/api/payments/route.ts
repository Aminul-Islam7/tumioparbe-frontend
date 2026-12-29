import { NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { paymentItems, payments } from '@/db/schema';
import { requireAdmin, requireUser } from '@/lib/auth/rbac';
import { manualPaymentSchema } from '@/lib/validators/academy';
import { fulfillPayment, generateReceiptNumber } from '@/lib/payments/fulfillment';
import { handleRouteError } from '@/lib/api/errors';

export async function GET(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const all = url.searchParams.get('all') === 'true' && guard.session.user.role === 'admin';

  const paymentRows = all
    ? await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200)
    : await db
        .select()
        .from(payments)
        .where(eq(payments.userId, guard.session.user.id))
        .orderBy(desc(payments.createdAt))
        .limit(100);

  if (paymentRows.length === 0) {
    return NextResponse.json({ payments: [] });
  }

  const items = await db
    .select()
    .from(paymentItems)
    .where(
      inArray(
        paymentItems.paymentId,
        paymentRows.map((p) => p.id)
      )
    );

  const enriched = paymentRows.map((p) => ({
    ...p,
    items: items.filter((i) => i.paymentId === p.id),
  }));

  return NextResponse.json({ payments: enriched });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = manualPaymentSchema.parse(body);

    const receiptNumber = generateReceiptNumber();
    const [created] = await db
      .insert(payments)
      .values({
        receiptNumber,
        userId: data.userId || null,
        payerName: data.payerName,
        payerPhone: data.payerPhone,
        payerEmail: data.payerEmail || null,
        purpose: data.purpose,
        method: data.method,
        status: 'completed',
        subtotalAmount: data.amount.toFixed(2),
        discountAmount: '0.00',
        totalAmount: data.amount.toFixed(2),
        merchantInvoiceNumber: receiptNumber,
        intentPayload: data.intentPayload || {},
        customNote: data.customNote || null,
        recordedByAdminId: guard.session.user.id,
      })
      .returning();

    await db.insert(paymentItems).values({
      paymentId: created.id,
      itemType:
        data.purpose === 'custom_payment'
          ? 'custom_fee'
          : data.purpose === 'membership'
            ? 'membership_fee'
            : data.purpose === 'form_submission'
              ? 'event_fee'
              : 'tuition_allowance',
      label: data.customNote || `Manual Payment (${data.purpose.replace('_', ' ')})`,
      labelBn: data.customNote || 'ম্যানুয়াল পেমেন্ট',
      amount: data.amount.toFixed(2),
    });

    await fulfillPayment(created.id, guard.session.user.id);

    return NextResponse.json({ payment: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not record manual payment.');
  }
}
