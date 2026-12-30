import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/rbac';
import { getGoogleMeetOAuthCredentials } from '@/lib/meet/client';

const STATE_COOKIE = 'tp_gmeet_oauth_state';

export async function GET(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) {
    const loginUrl = new URL('/login?next=/admin/settings', req.url);
    return NextResponse.redirect(loginUrl);
  }

  const { clientId, clientSecret } = getGoogleMeetOAuthCredentials();
  const url = new URL(req.url);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, '');

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${appUrl}/admin/settings?meet=error&reason=${encodeURIComponent(
        'Missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in environment variables.'
      )}`
    );
  }

  const state = crypto.randomBytes(24).toString('hex');
  const redirectUri = `${appUrl}/api/admin/meet/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/meetings.space.created https://www.googleapis.com/auth/userinfo.email'
  );
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set('state', state);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return res;
}
