import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { emailLogs, emailSettings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { handleRouteError } from '@/lib/api/errors';

const toggleSchema = z.object({
  id: z.string().uuid(),
  isEnabled: z.boolean(),
  subjectTemplate: z.string().trim().min(2).max(200).optional(),
});

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const [settings, logs] = await Promise.all([
    db.select().from(emailSettings),
    db.select().from(emailLogs).orderBy(desc(emailLogs.createdAt)).limit(100),
  ]);

  return NextResponse.json({ settings, logs });
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = toggleSchema.parse(body);

    const [updated] = await db
      .update(emailSettings)
      .set({
        isEnabled: data.isEnabled,
        ...(data.subjectTemplate ? { subjectTemplate: data.subjectTemplate } : {}),
        updatedAt: new Date(),
      })
      .where(eq(emailSettings.id, data.id))
      .returning();

    return NextResponse.json({ setting: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update email setting.');
  }
}
