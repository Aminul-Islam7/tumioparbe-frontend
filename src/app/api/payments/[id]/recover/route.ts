import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { payments } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { recoverBkashPayment } from '@/lib/payments/recovery';
import { apiError } from '@/lib/api/errors';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const [payment] = await db
    .select({ id: payments.id, userId: payments.userId })
    .from(payments)
    .where(eq(payments.id, id))
    .limit(1);

  if (!payment) return apiError('Payment not found.', 404);
  if (guard.session.user.role !== 'admin' && payment.userId !== guard.session.user.id) {
    return apiError('Not authorized to recover this payment.', 403);
  }

  const result = await recoverBkashPayment(id, guard.session.user.id);
  return NextResponse.json({ result });
}
