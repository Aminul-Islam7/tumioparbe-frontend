import { NextResponse } from 'next/server';
import { and, desc, eq, lt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { activityLogs, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { handleRouteError } from '@/lib/api/errors';

const pruneSchema = z.object({
  olderThanDays: z.coerce.number().int().min(30).max(730).default(90),
});

export async function GET(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const severity = url.searchParams.get('severity') || 'all';

  const rows = await db
    .select({
      id: activityLogs.id,
      actionType: activityLogs.actionType,
      severity: activityLogs.severity,
      entityType: activityLogs.entityType,
      entityId: activityLogs.entityId,
      metadata: activityLogs.metadata,
      ipAddress: activityLogs.ipAddress,
      createdAt: activityLogs.createdAt,
      actorName: users.name,
      actorPhone: users.phone,
    })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.actorUserId, users.id))
    .orderBy(desc(activityLogs.createdAt))
    .limit(250);

  const filtered = rows.filter((r) => {
    if (severity !== 'all' && r.severity !== severity) return false;
    if (q) {
      const hay = `${r.actionType} ${r.actorName || ''} ${r.actorPhone || ''} ${r.entityType || ''} ${JSON.stringify(r.metadata)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({ logs: filtered });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { olderThanDays } = pruneSchema.parse(body);
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

    const deleted = await db
      .delete(activityLogs)
      .where(and(eq(activityLogs.severity, 'standard'), lt(activityLogs.createdAt, cutoff)))
      .returning({ id: activityLogs.id });

    return NextResponse.json({ prunedCount: deleted.length, cutoff: cutoff.toISOString() });
  } catch (err) {
    return handleRouteError(err, 'Could not prune activity logs.');
  }
}
