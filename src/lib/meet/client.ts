import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { googleMeetTokens, users } from '@/db/schema';
import { logActivity } from '@/lib/activity';
import { sendTransactionalEmail } from '@/lib/email/resend';

export function getGoogleMeetOAuthCredentials() {
  const clientId = (process.env.GOOGLE_MEET_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (
    process.env.GOOGLE_MEET_CLIENT_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    ''
  ).trim();
  const envRefreshToken = (process.env.GOOGLE_MEET_REFRESH_TOKEN || '').trim();
  return { clientId, clientSecret, envRefreshToken };
}

export function isGoogleMeetOAuthAppConfigured(): boolean {
  const { clientId, clientSecret } = getGoogleMeetOAuthCredentials();
  return Boolean(clientId && clientSecret);
}

/**
 * Sync check for env-only configuration (kept for backward compatibility).
 * Prefer `hasGoogleMeetCredentials()` which also checks the Neon DB token.
 */
export function isGoogleMeetConfigured(): boolean {
  const { clientId, clientSecret, envRefreshToken } = getGoogleMeetOAuthCredentials();
  return Boolean(clientId && clientSecret && envRefreshToken);
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

export function clearGoogleMeetTokenCache() {
  cachedAccessToken = null;
}

export interface GoogleMeetConnectionStatus {
  oauthAppConfigured: boolean;
  connected: boolean;
  source: 'database' | 'env' | 'none';
  status: 'connected' | 'expired' | 'disconnected';
  connectedEmail: string | null;
  lastError: string | null;
  updatedAt: string | null;
}

export async function getGoogleMeetConnectionStatus(): Promise<GoogleMeetConnectionStatus> {
  const { clientId, clientSecret, envRefreshToken } = getGoogleMeetOAuthCredentials();
  const oauthAppConfigured = Boolean(clientId && clientSecret);

  const [row] = await db
    .select()
    .from(googleMeetTokens)
    .where(eq(googleMeetTokens.id, 1))
    .limit(1);

  if (row && row.refreshToken) {
    return {
      oauthAppConfigured,
      connected: oauthAppConfigured && row.status === 'connected',
      source: 'database',
      status: row.status,
      connectedEmail: row.connectedEmail,
      lastError: row.lastError,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  if (oauthAppConfigured && envRefreshToken) {
    return {
      oauthAppConfigured,
      connected: true,
      source: 'env',
      status: 'connected',
      connectedEmail: null,
      lastError: row?.lastError || null,
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  }

  return {
    oauthAppConfigured,
    connected: false,
    source: 'none',
    status: row?.status === 'expired' ? 'expired' : 'disconnected',
    connectedEmail: row?.connectedEmail || null,
    lastError: row?.lastError || null,
    updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
  };
}

export async function hasGoogleMeetCredentials(): Promise<boolean> {
  const status = await getGoogleMeetConnectionStatus();
  return status.connected;
}

async function handleInvalidGrant(detail: string) {
  cachedAccessToken = null;
  const now = new Date();

  const [existing] = await db
    .select()
    .from(googleMeetTokens)
    .where(eq(googleMeetTokens.id, 1))
    .limit(1);

  const shouldAlert =
    !existing?.lastAlertSentAt ||
    now.getTime() - existing.lastAlertSentAt.getTime() > 24 * 60 * 60 * 1000;

  await db
    .insert(googleMeetTokens)
    .values({
      id: 1,
      status: 'expired',
      lastError: detail,
      lastAlertSentAt: shouldAlert ? now : existing?.lastAlertSentAt || null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: googleMeetTokens.id,
      set: {
        status: 'expired',
        lastError: detail,
        lastAlertSentAt: shouldAlert ? now : existing?.lastAlertSentAt || null,
        updatedAt: now,
      },
    });

  await logActivity({
    actionType: 'google_meet_token_expired',
    severity: 'critical',
    entityType: 'google_meet',
    metadata: { error: detail },
  }).catch(() => {});

  if (shouldAlert) {
    const [admin] = await db
      .select({ contactEmail: users.contactEmail })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);
    const alertEmail = admin?.contactEmail || process.env.SEED_ADMIN_EMAIL;
    if (alertEmail) {
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/+$/, '');
      await sendTransactionalEmail({
        to: alertEmail,
        emailType: 'google_meet_token_expired',
        subject: 'Action Required: Google Meet Connection Expired — Tumio Parbe',
        heading: 'Google Meet Connection Expired',
        bodyHtml: `<p>Your Google Meet OAuth refresh token expired or was revoked (<code>${detail}</code>).</p><p>Open <strong>Admin → Settings</strong> and click <strong>Reconnect Google Meet</strong> to restore automatic Meet link creation. Batches with a fallback link will continue working in the meantime.</p>`,
        ctaLabel: 'Reconnect Google Meet',
        ctaUrl: appUrl ? `${appUrl}/admin/settings` : undefined,
      }).catch(() => {});
    }
  }
}

async function getGoogleAccessToken(): Promise<string> {
  const { clientId, clientSecret, envRefreshToken } = getGoogleMeetOAuthCredentials();
  if (!clientId || !clientSecret) {
    throw new Error('Google Meet OAuth Client ID/Secret are not configured.');
  }

  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  // Prefer Neon PostgreSQL token row; fall back to env var
  const [row] = await db
    .select()
    .from(googleMeetTokens)
    .where(eq(googleMeetTokens.id, 1))
    .limit(1);

  if (
    row &&
    row.status === 'connected' &&
    row.accessToken &&
    row.expiresAt &&
    row.expiresAt.getTime() > Date.now() + 60_000
  ) {
    cachedAccessToken = {
      token: row.accessToken,
      expiresAt: row.expiresAt.getTime(),
    };
    return row.accessToken;
  }

  const refreshToken = row?.refreshToken || envRefreshToken;
  if (!refreshToken) {
    throw new Error('Google Meet is not connected. Connect it in Admin → Settings.');
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    const errCode = String(data.error || '');
    const errDesc = String(data.error_description || 'Failed to refresh Google OAuth access token.');
    if (errCode === 'invalid_grant' || errDesc.toLowerCase().includes('expired or revoked')) {
      await handleInvalidGrant(`${errCode || 'invalid_grant'}: ${errDesc}`);
    }
    throw new Error(errDesc);
  }

  const expiresInSec = Number(data.expires_in) || 3500;
  const expiresAtDate = new Date(Date.now() + expiresInSec * 1000);

  cachedAccessToken = {
    token: data.access_token as string,
    expiresAt: expiresAtDate.getTime(),
  };

  // Persist refreshed access token in DB if using DB-stored token
  if (row?.refreshToken) {
    await db
      .update(googleMeetTokens)
      .set({
        accessToken: data.access_token as string,
        expiresAt: expiresAtDate,
        status: 'connected',
        lastError: null,
        updatedAt: new Date(),
      })
      .where(eq(googleMeetTokens.id, 1))
      .catch(() => {});
  }

  return cachedAccessToken.token;
}

export interface MeetSpaceResult {
  name: string;
  meetingUri: string;
  meetingCode?: string;
  activeConference?: {
    conferenceRecord?: string;
  };
}

/**
 * POST https://meet.googleapis.com/v2/spaces
 */
export async function createMeetSpace(): Promise<MeetSpaceResult> {
  const token = await getGoogleAccessToken();
  const res = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      config: {
        accessType: 'OPEN',
        entryPointAccess: 'ALL',
      },
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.name || !data.meetingUri) {
    throw new Error(data.error?.message || 'Failed to create Google Meet space.');
  }
  return data as MeetSpaceResult;
}

/**
 * GET https://meet.googleapis.com/v2/{name=spaces/*}
 */
export async function getMeetSpace(spaceName: string): Promise<MeetSpaceResult | null> {
  if (!spaceName || !(await hasGoogleMeetCredentials())) return null;
  const token = await getGoogleAccessToken();
  const res = await fetch(`https://meet.googleapis.com/v2/${spaceName}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  return (await res.json()) as MeetSpaceResult;
}

/**
 * POST https://meet.googleapis.com/v2/{name=spaces/*}:endActiveConference
 */
export async function endMeetActiveConference(spaceName: string): Promise<void> {
  if (!spaceName || !(await hasGoogleMeetCredentials())) return;
  const token = await getGoogleAccessToken();
  await fetch(`https://meet.googleapis.com/v2/${spaceName}:endActiveConference`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  }).catch(() => {});
}

/**
 * PATCH https://meet.googleapis.com/v2/{name=spaces/*}?updateMask=config.accessType
 * Locks the Meet link so no one can rejoin after class ends.
 */
export async function lockMeetSpace(spaceName: string): Promise<void> {
  if (!spaceName || !(await hasGoogleMeetCredentials())) return;
  const token = await getGoogleAccessToken();
  await fetch(
    `https://meet.googleapis.com/v2/${spaceName}?updateMask=config.accessType`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        config: {
          accessType: 'RESTRICTED',
        },
      }),
    }
  ).catch(() => {});
}
