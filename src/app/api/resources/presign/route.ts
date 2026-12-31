import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { systemSettings } from '@/db/schema';
import { requireTeacher } from '@/lib/auth/rbac';
import { createPresignedUploadUrl, isR2Configured } from '@/lib/storage/r2';
import { apiError, handleRouteError } from '@/lib/api/errors';

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.number().int().positive().optional(),
  folder: z.enum(['resources', 'courses', 'forms']).optional().default('resources'),
});

export async function POST(req: Request) {
  const guard = await requireTeacher();
  if (!guard.ok) return guard.response;

  if (!isR2Configured()) {
    return apiError('File storage (Cloudflare R2) is not configured yet.', 503);
  }

  try {
    const body = await req.json();
    const { fileName, contentType, fileSizeBytes, folder } = presignSchema.parse(body);

    const [settings] = await db
      .select({ maxResourceUploadSizeMb: systemSettings.maxResourceUploadSizeMb })
      .from(systemSettings)
      .where(eq(systemSettings.id, 1))
      .limit(1);

    const maxMb = settings?.maxResourceUploadSizeMb ?? 5;
    const maxBytes = maxMb * 1024 * 1024;
    if (folder === 'resources' && typeof fileSizeBytes === 'number' && fileSizeBytes > maxBytes) {
      return apiError(
        `"${fileName}" exceeds the maximum upload size limit of ${maxMb} MB.`,
        413
      );
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;
    const uploadUrl = await createPresignedUploadUrl({ key, contentType });

    return NextResponse.json({ key, uploadUrl, maxUploadSizeMb: maxMb });
  } catch (err) {
    return handleRouteError(err, 'Could not generate upload link.');
  }
}
