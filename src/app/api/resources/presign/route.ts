import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTeacher } from '@/lib/auth/rbac';
import { createPresignedUploadUrl, isR2Configured } from '@/lib/storage/r2';
import { apiError, handleRouteError } from '@/lib/api/errors';

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(3).max(120),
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
    const { fileName, contentType, folder } = presignSchema.parse(body);
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;
    const uploadUrl = await createPresignedUploadUrl({ key, contentType });

    return NextResponse.json({ key, uploadUrl });
  } catch (err) {
    return handleRouteError(err, 'Could not generate upload link.');
  }
}
