import { db } from '@/db';
import { activityLogs } from '@/db/schema';

export type ActivitySeverity = 'critical' | 'standard';

export interface LogActivityParams {
  actorUserId?: string | null;
  actionType: string;
  severity?: ActivitySeverity;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    await db.insert(activityLogs).values({
      actorUserId: params.actorUserId ?? null,
      actionType: params.actionType,
      severity: params.severity ?? 'standard',
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
      metadata: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error('[activity] Failed to write activity log:', err);
  }
}

export function extractClientIp(headers: Headers): string | null {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || null;
  }
  return headers.get('x-real-ip') || null;
}
