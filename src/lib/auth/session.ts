import crypto from 'crypto';
import { cookies } from 'next/headers';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { db } from '@/db';
import { sessions, users, systemSettings } from '@/db/schema';

export const SESSION_COOKIE_NAME = 'tp_session';
const SESSION_TTL_DAYS = 30;

export interface SessionUser {
  id: string;
  name: string;
  phone: string;
  phoneVerified: boolean;
  contactEmail: string | null;
  district: string | null;
  facebookProfile: string | null;
  role: 'user' | 'teacher' | 'admin';
  accountType: 'parent' | 'self';
  maxDevices: number | null;
  preferredLang: 'bn' | 'en';
  isActive: boolean;
}

export interface ActiveSessionContext {
  sessionId: string;
  token: string;
  expiresAt: Date;
  deviceLabel: string | null;
  user: SessionUser;
}

export function parseDeviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'Unknown Device';
  const ua = userAgent.toLowerCase();

  let os = 'Desktop';
  if (ua.includes('iphone')) os = 'iPhone';
  else if (ua.includes('ipad')) os = 'iPad';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('mac os') || ua.includes('macintosh')) os = 'Mac';
  else if (ua.includes('linux')) os = 'Linux';

  let browser = 'Browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/') && !ua.includes('edg/')) browser = 'Chrome';
  else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';
  else if (ua.includes('firefox/')) browser = 'Firefox';

  return `${browser} on ${os}`;
}

export async function getActiveSessionsForUser(userId: string) {
  const now = new Date();
  return db
    .select({
      id: sessions.id,
      deviceLabel: sessions.deviceLabel,
      ipAddress: sessions.ipAddress,
      createdAt: sessions.createdAt,
      updatedAt: sessions.updatedAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)))
    .orderBy(desc(sessions.updatedAt));
}

export async function getEffectiveDeviceLimit(user: {
  role: 'user' | 'teacher' | 'admin';
  maxDevices: number | null;
}): Promise<number | null> {
  // Decision 8A: Unlimited for Teachers & Admins
  if (user.role === 'teacher' || user.role === 'admin') {
    return null;
  }
  if (typeof user.maxDevices === 'number' && user.maxDevices > 0) {
    return user.maxDevices;
  }
  const [settings] = await db
    .select({ defaultMaxDevices: systemSettings.defaultMaxDevices })
    .from(systemSettings)
    .limit(1);
  return settings?.defaultMaxDevices ?? 2;
}

export async function createSessionForUser(params: {
  userId: string;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  const token = crypto.randomBytes(32).toString('hex');
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const deviceLabel = parseDeviceLabel(params.userAgent);

  await db.insert(sessions).values({
    id: sessionId,
    token,
    userId: params.userId,
    expiresAt,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    deviceLabel,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });

  return { sessionId, token, expiresAt, deviceLabel };
}

export async function getCurrentSession(): Promise<ActiveSessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const now = new Date();
  const rows = await db
    .select({
      sessionId: sessions.id,
      token: sessions.token,
      expiresAt: sessions.expiresAt,
      deviceLabel: sessions.deviceLabel,
      user: {
        id: users.id,
        name: users.name,
        phone: users.phone,
        phoneVerified: users.phoneVerified,
        contactEmail: users.contactEmail,
        district: users.district,
        facebookProfile: users.facebookProfile,
        role: users.role,
        accountType: users.accountType,
        maxDevices: users.maxDevices,
        preferredLang: users.preferredLang,
        isActive: users.isActive,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row || !row.user.isActive) return null;

  return row;
}

export async function revokeSessionByToken(token: string) {
  await db.delete(sessions).where(eq(sessions.token, token));
}

export async function revokeAllUserSessions(userId: string, exceptSessionId?: string) {
  if (exceptSessionId) {
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.id, exceptSessionId)));
  } else {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await revokeSessionByToken(token);
  }
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
