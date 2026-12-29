import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/rbac';
import { syncBatchLiveSession, type LiveSessionState } from '@/lib/meet/lifecycle';

export async function GET(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const batchIdsParam = url.searchParams.get('batchIds') || '';
  const batchIds = batchIdsParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

  const sessionsByBatch: Record<string, LiveSessionState | null> = {};

  await Promise.all(
    batchIds.map(async (batchId) => {
      try {
        sessionsByBatch[batchId] = await syncBatchLiveSession(batchId);
      } catch (err) {
        console.error('[live-status] sync error for batch', batchId, err);
        sessionsByBatch[batchId] = null;
      }
    })
  );

  return NextResponse.json({
    serverNow: new Date().toISOString(),
    sessions: sessionsByBatch,
  });
}
