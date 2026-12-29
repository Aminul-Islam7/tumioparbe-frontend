import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getActiveSessionsForUser } from '@/lib/auth/session';
import { updateProfileSchema } from '@/lib/validators/auth';
import { handleRouteError } from '@/lib/api/errors';

export async function GET() {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const activeDevices = await getActiveSessionsForUser(guard.session.user.id);

  return NextResponse.json({
    user: guard.session.user,
    currentSessionId: guard.session.sessionId,
    activeDevices: activeDevices.map((d) => ({
      id: d.id,
      deviceLabel: d.deviceLabel || 'Unknown Device',
      isCurrent: d.id === guard.session.sessionId,
      createdAt: d.createdAt,
      lastActiveAt: d.updatedAt,
    })),
  });
}

export async function PATCH(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = updateProfileSchema.parse(body);

    const [updated] = await db
      .update(users)
      .set({
        name: data.name,
        contactEmail: data.contactEmail || null,
        address: data.address || null,
        facebookProfile: data.facebookProfile || null,
        ...(data.preferredLang ? { preferredLang: data.preferredLang } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, guard.session.user.id))
      .returning({
        id: users.id,
        name: users.name,
        phone: users.phone,
        contactEmail: users.contactEmail,
        address: users.address,
        facebookProfile: users.facebookProfile,
        role: users.role,
        accountType: users.accountType,
        preferredLang: users.preferredLang,
      });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update profile.');
  }
}
