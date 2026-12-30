import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/rbac';
import { getGoogleMeetConnectionStatus } from '@/lib/meet/client';

export async function GET(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, '');
  const redirectUri = `${appUrl}/api/admin/meet/callback`;
  const status = await getGoogleMeetConnectionStatus();

  return NextResponse.json({
    ...status,
    redirectUri,
  });
}
