import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/rbac';
import { reconcileStaleBkashPayments } from '@/lib/payments/recovery';

export async function POST() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const results = await reconcileStaleBkashPayments(guard.session.user.id);
  return NextResponse.json({
    checked: results.length,
    recovered: results.filter((r) => r.status === 'recovered').length,
    results,
  });
}
