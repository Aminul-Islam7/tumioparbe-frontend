import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { passwordResetTokens, teacherAssignments, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { extractClientIp, logActivity } from '@/lib/activity';
import { apiError, handleRouteError } from '@/lib/api/errors';

const patchUserSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_user'),
    userId: z.string(),
    role: z.enum(['user', 'teacher', 'admin']).optional(),
    maxDevices: z.coerce.number().int().min(1).max(20).nullable().optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('generate_reset_link'),
    userId: z.string(),
  }),
  z.object({
    action: z.literal('assign_teacher'),
    teacherId: z.string(),
    courseId: z.string().uuid(),
    batchId: z.string().uuid().nullable().optional(),
  }),
]);

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const [userRows, assignments] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        contactEmail: users.contactEmail,
        role: users.role,
        accountType: users.accountType,
        maxDevices: users.maxDevices,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(200),
    db.select().from(teacherAssignments),
  ]);

  return NextResponse.json({ users: userRows, teacherAssignments: assignments });
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = patchUserSchema.parse(body);
    const ipAddress = extractClientIp(req.headers);

    if (parsed.action === 'update_user') {
      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.role !== undefined) update.role = parsed.role;
      if (parsed.maxDevices !== undefined) update.maxDevices = parsed.maxDevices;
      if (parsed.isActive !== undefined) update.isActive = parsed.isActive;

      const [updated] = await db
        .update(users)
        .set(update)
        .where(eq(users.id, parsed.userId))
        .returning({ id: users.id, role: users.role, maxDevices: users.maxDevices, isActive: users.isActive });

      if (!updated) return apiError('User not found.', 404);

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.user_updated',
        severity: 'critical',
        entityType: 'user',
        entityId: parsed.userId,
        metadata: update,
        ipAddress,
      });

      return NextResponse.json({ user: updated });
    }

    if (parsed.action === 'generate_reset_link') {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await db.insert(passwordResetTokens).values({
        userId: parsed.userId,
        tokenHash,
        createdByAdminId: guard.session.user.id,
        expiresAt,
      });

      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
      const resetUrl = `${origin}/reset-password?token=${rawToken}`;

      await logActivity({
        actorUserId: guard.session.user.id,
        actionType: 'admin.password_reset_link_generated',
        severity: 'critical',
        entityType: 'user',
        entityId: parsed.userId,
        ipAddress,
      });

      return NextResponse.json({ resetUrl, expiresAt: expiresAt.toISOString() });
    }

    // assign_teacher
    await db
      .insert(teacherAssignments)
      .values({
        teacherId: parsed.teacherId,
        courseId: parsed.courseId,
        batchId: parsed.batchId || null,
      })
      .onConflictDoNothing();

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError(err, 'Could not update user.');
  }
}
