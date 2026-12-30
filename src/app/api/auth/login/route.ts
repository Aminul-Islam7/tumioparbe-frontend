import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { verifyPassword } from 'better-auth/crypto';
import { db } from '@/db';
import { accounts, users } from '@/db/schema';
import { loginSchema } from '@/lib/validators/auth';
import {
  createSessionForUser,
  getActiveSessionsForUser,
  getEffectiveDeviceLimit,
  revokeAllUserSessions,
} from '@/lib/auth/session';
import { extractClientIp, logActivity } from '@/lib/activity';
import { checkRateLimit } from '@/lib/security';
import { apiError, handleRouteError } from '@/lib/api/errors';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, password, forceLogoutOthers } = loginSchema.parse(body);

    const ipAddress = extractClientIp(req.headers);
    const limit = checkRateLimit(`login:${ipAddress || 'unknown'}:${phone}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return apiError(
        `Too many login attempts. Please try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
        429
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (!user || !user.isActive) {
      return apiError('Invalid phone number or password.', 401);
    }

    const [cred] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, 'credential')))
      .limit(1);

    if (!cred?.password) {
      return apiError('Invalid phone number or password.', 401);
    }

    const valid = await verifyPassword({ hash: cred.password, password });
    if (!valid) {
      return apiError('Invalid phone number or password.', 401);
    }

    const maxDevices = await getEffectiveDeviceLimit({
      role: user.role,
      maxDevices: user.maxDevices,
    });

    if (maxDevices !== null) {
      const activeSessions = await getActiveSessionsForUser(user.id);
      if (activeSessions.length >= maxDevices) {
        if (!forceLogoutOthers) {
          return NextResponse.json(
            {
              error: 'Device limit reached. Sign out of other devices to continue.',
              code: 'DEVICE_LIMIT_EXCEEDED',
              maxDevices,
              activeDevices: activeSessions.map((s) => ({
                id: s.id,
                deviceLabel: s.deviceLabel || 'Unknown Device',
                lastActiveAt: s.updatedAt,
              })),
            },
            { status: 409 }
          );
        }

        await revokeAllUserSessions(user.id);
      }
    }

    const userAgent = req.headers.get('user-agent');
    await createSessionForUser({ userId: user.id, ipAddress, userAgent });

    await logActivity({
      actorUserId: user.id,
      actionType: forceLogoutOthers ? 'user.login_force_evict' : 'user.login',
      severity: 'standard',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        accountType: user.accountType,
        preferredLang: user.preferredLang,
      },
    });
  } catch (err) {
    return handleRouteError(err, 'Could not sign in. Please try again.');
  }
}
