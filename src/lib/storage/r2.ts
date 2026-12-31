import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || '';
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || '';
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || '';

export function isR2Configured(): boolean {
  return Boolean(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET_NAME);
}

function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 storage is not configured.');
  }
  return new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const client = getR2Client();
  const cmd = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: params.key,
    ContentType: params.contentType,
  });
  return getSignedUrl(client, cmd, { expiresIn: params.expiresInSeconds ?? 600 });
}

export async function createPresignedReadUrl(params: {
  key: string;
  expiresInSeconds?: number;
  downloadFileName?: string;
}): Promise<string> {
  const client = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: params.key,
    ...(params.downloadFileName
      ? { ResponseContentDisposition: `attachment; filename="${params.downloadFileName}"` }
      : { ResponseContentDisposition: 'inline' }),
  });
  return getSignedUrl(client, cmd, { expiresIn: params.expiresInSeconds ?? 900 });
}

export async function deleteR2Object(key: string): Promise<void> {
  if (!isR2Configured() || !key) return;
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
    })
  );
}
