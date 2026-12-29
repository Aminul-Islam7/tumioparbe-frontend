const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_MEET_REFRESH_TOKEN = process.env.GOOGLE_MEET_REFRESH_TOKEN || '';

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

export function isGoogleMeetConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_MEET_REFRESH_TOKEN);
}

async function getGoogleAccessToken(): Promise<string> {
  if (!isGoogleMeetConfigured()) {
    throw new Error('Google Meet API credentials are not configured.');
  }

  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const body = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    client_secret: GOOGLE_CLIENT_SECRET,
    refresh_token: GOOGLE_MEET_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Failed to refresh Google OAuth access token.');
  }

  cachedAccessToken = {
    token: data.access_token as string,
    expiresAt: Date.now() + (Number(data.expires_in) || 3500) * 1000,
  };

  return cachedAccessToken.token;
}

export interface MeetSpaceResult {
  name: string; // e.g., "spaces/abc-defg-hij"
  meetingUri: string; // e.g., "https://meet.google.com/abc-defg-hij"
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
  if (!isGoogleMeetConfigured() || !spaceName) return null;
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
  if (!isGoogleMeetConfigured() || !spaceName) return;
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
  if (!isGoogleMeetConfigured() || !spaceName) return;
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
