import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { googleMeetTokens } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { clearGoogleMeetTokenCache, getGoogleMeetOAuthCredentials } from '@/lib/meet/client';
import { timingSafeEqualHex } from '@/lib/security';
import { logActivity } from '@/lib/activity';

const STATE_COOKIE = 'tp_gmeet_oauth_state';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, '');
  const settingsUrl = `${appUrl}/admin/settings`;

  const guard = await requireAdmin();
  if (!guard.ok) {
    return NextResponse.redirect(`${appUrl}/login?next=/admin/settings`);
  }

  const errorParam = url.searchParams.get('error');
  if (errorParam) {
    return NextResponse.redirect(
      `${settingsUrl}?meet=error&reason=${encodeURIComponent(errorParam)}`
    );
  }

  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';

  const cookieStore = await cookies();
  const savedState = cookieStore.get(STATE_COOKIE)?.value || '';

  if (!code || !state || !savedState || !timingSafeEqualHex(state, savedState)) {
    return NextResponse.redirect(
      `${settingsUrl}?meet=error&reason=${encodeURIComponent(
        'Invalid or expired OAuth state. Please try connecting again.'
      )}`
    );
  }

  const { clientId, clientSecret } = getGoogleMeetOAuthCredentials();
  const redirectUri = `${appUrl}/api/admin/meet/callback`;

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed.');
    }

    const refreshToken = tokenData.refresh_token as string | undefined;
    if (!refreshToken) {
      throw new Error(
        'Google did not return a refresh_token. Please revoke previous access or try again with consent.'
      );
    }

    // Best-effort fetch of connected host Google email
    let connectedEmail: string | null = null;
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (infoRes.ok) {
        const info = await infoRes.json();
        connectedEmail = typeof info.email === 'string' ? info.email : null;
      }
    } catch {
      // Optional
    }

    const expiresAt = new Date(Date.now() + (Number(tokenData.expires_in) || 3500) * 1000);
    const now = new Date();

    await db
      .insert(googleMeetTokens)
      .values({
        id: 1,
        refreshToken,
        accessToken: tokenData.access_token as string,
        expiresAt,
        connectedEmail,
        status: 'connected',
        lastError: null,
        connectedByUserId: guard.session.user.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: googleMeetTokens.id,
        set: {
          refreshToken,
          accessToken: tokenData.access_token as string,
          expiresAt,
          connectedEmail,
          status: 'connected',
          lastError: null,
          connectedByUserId: guard.session.user.id,
          updatedAt: now,
        },
      });

    clearGoogleMeetTokenCache();

    await logActivity({
      actorUserId: guard.session.user.id,
      actionType: 'google_meet_connected',
      severity: 'standard',
      entityType: 'google_meet',
      metadata: { connectedEmail },
    });

    const res = NextResponse.redirect(`${settingsUrl}?meet=connected`);
    res.cookies.delete(STATE_COOKIE);
    return res;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Google Meet connection failed.';
    const res = NextResponse.redirect(
      `${settingsUrl}?meet=error&reason=${encodeURIComponent(reason)}`
    );
    res.cookies.delete(STATE_COOKIE);
    return res;
  }
}
