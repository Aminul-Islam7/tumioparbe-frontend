import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { systemSettings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { handleRouteError } from '@/lib/api/errors';

const settingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(120).optional(),
  supportWhatsapp: z.string().trim().max(40).optional(),
  supportPhoneRaw: z.string().trim().max(20).optional(),
  smsEnabled: z.boolean().optional(),
  smsRateBdt: z.coerce.number().min(0).max(10).optional(),
  defaultMaxDevices: z.coerce.number().int().min(1).max(20).optional(),
  maxResourceUploadSizeMb: z.coerce.number().int().min(1).max(200).optional(),
  metaPixelId: z.string().trim().max(60).nullable().optional(),
  googleAnalyticsId: z.string().trim().max(60).nullable().optional(),
});

export async function GET() {
  const [settings] = await db.select().from(systemSettings).where(eq(systemSettings.id, 1)).limit(1);
  return NextResponse.json({ settings: settings ?? null });
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = settingsSchema.parse(body);

    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (data.organizationName !== undefined) update.organizationName = data.organizationName;
    if (data.supportWhatsapp !== undefined) update.supportWhatsapp = data.supportWhatsapp;
    if (data.supportPhoneRaw !== undefined) update.supportPhoneRaw = data.supportPhoneRaw;
    if (data.smsEnabled !== undefined) update.smsEnabled = data.smsEnabled;
    if (data.smsRateBdt !== undefined) update.smsRateBdt = data.smsRateBdt.toFixed(2);
    if (data.defaultMaxDevices !== undefined) update.defaultMaxDevices = data.defaultMaxDevices;
    if (data.maxResourceUploadSizeMb !== undefined) {
      update.maxResourceUploadSizeMb = data.maxResourceUploadSizeMb;
    }
    if (data.metaPixelId !== undefined) update.metaPixelId = data.metaPixelId || null;
    if (data.googleAnalyticsId !== undefined) update.googleAnalyticsId = data.googleAnalyticsId || null;

    const [updated] = await db
      .insert(systemSettings)
      .values({ id: 1, ...update })
      .onConflictDoUpdate({
        target: systemSettings.id,
        set: update,
      })
      .returning();

    return NextResponse.json({ settings: updated });
  } catch (err) {
    return handleRouteError(err, 'Could not update system settings.');
  }
}
