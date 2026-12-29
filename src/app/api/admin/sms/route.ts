import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { smsLogs, smsTemplates } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { sendSms } from '@/lib/sms/greenweb';
import { handleRouteError } from '@/lib/api/errors';

const updateTemplateSchema = z.object({
  id: z.string().uuid(),
  body: z.string().trim().min(5).max(1000),
  isActive: z.boolean(),
});

const sendCustomSmsSchema = z.object({
  phones: z.array(z.string().min(10)).min(1),
  message: z.string().trim().min(2).max(1000),
});

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const [templates, logs] = await Promise.all([
    db.select().from(smsTemplates),
    db.select().from(smsLogs).orderBy(desc(smsLogs.createdAt)).limit(100),
  ]);

  const totalSpent = logs.reduce((sum, l) => sum + (Number(l.totalCost) || 0), 0);
  return NextResponse.json({ templates, logs, totalSpent });
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = updateTemplateSchema.parse(body);

    const [updated] = await db
      .update(smsTemplates)
      .set({
        body: data.body,
        isActive: data.isActive,
        updatedByUserId: guard.session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(smsTemplates.id, data.id))
      .returning();

    return NextResponse.json({ template: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update SMS template.');
  }
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = sendCustomSmsSchema.parse(body);

    const res = await sendSms({
      to: data.phones,
      message: data.message,
      sentByUserId: guard.session.user.id,
    });

    return NextResponse.json(res);
  } catch (err) {
    return handleRouteError(err, 'Could not send SMS.');
  }
}
