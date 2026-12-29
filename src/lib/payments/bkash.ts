import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { bkashTokens } from '@/db/schema';

const BKASH_BASE_URL =
  process.env.BKASH_BASE_URL || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
const BKASH_APP_KEY = process.env.BKASH_APP_KEY || '';
const BKASH_APP_SECRET = process.env.BKASH_APP_SECRET || '';
const BKASH_USERNAME = process.env.BKASH_USERNAME || '';
const BKASH_PASSWORD = process.env.BKASH_PASSWORD || '';

export function isBkashConfigured(): boolean {
  return Boolean(BKASH_APP_KEY && BKASH_APP_SECRET && BKASH_USERNAME && BKASH_PASSWORD);
}

export async function getBkashToken(): Promise<string> {
  if (!isBkashConfigured()) {
    throw new Error('bKash gateway credentials are not configured.');
  }

  const [cached] = await db.select().from(bkashTokens).where(eq(bkashTokens.id, 1)).limit(1);
  if (cached && cached.expiresAt.getTime() > Date.now() + 60_000) {
    return cached.idToken;
  }

  const res = await fetch(`${BKASH_BASE_URL}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: BKASH_USERNAME,
      password: BKASH_PASSWORD,
    },
    body: JSON.stringify({
      app_key: BKASH_APP_KEY,
      app_secret: BKASH_APP_SECRET,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.id_token) {
    throw new Error(data.statusMessage || 'Failed to obtain bKash grant token.');
  }

  const expiresInSec = Number(data.expires_in) || 3500;
  const expiresAt = new Date(Date.now() + expiresInSec * 1000);

  await db
    .insert(bkashTokens)
    .values({
      id: 1,
      idToken: data.id_token,
      refreshToken: data.refresh_token || null,
      expiresAt,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: bkashTokens.id,
      set: {
        idToken: data.id_token,
        refreshToken: data.refresh_token || null,
        expiresAt,
        updatedAt: new Date(),
      },
    });

  return data.id_token as string;
}

export interface CreateBkashPaymentResult {
  paymentID: string;
  bkashURL: string;
  paymentCreateTime?: string;
  statusCode?: string;
  statusMessage?: string;
}

export async function createBkashPayment(params: {
  amount: number;
  merchantInvoiceNumber: string;
  payerReference: string;
  callbackURL: string;
}): Promise<CreateBkashPaymentResult> {
  const token = await getBkashToken();
  const res = await fetch(`${BKASH_BASE_URL}/tokenized/checkout/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
      'X-APP-Key': BKASH_APP_KEY,
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: params.payerReference,
      callbackURL: params.callbackURL,
      amount: params.amount.toFixed(2),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: params.merchantInvoiceNumber,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.paymentID || !data.bkashURL) {
    throw new Error(data.statusMessage || 'Failed to initiate bKash payment.');
  }

  return data as CreateBkashPaymentResult;
}

export interface ExecuteBkashPaymentResult {
  paymentID?: string;
  trxID?: string;
  transactionStatus?: string;
  amount?: string;
  paymentExecuteTime?: string;
  statusCode?: string;
  statusMessage?: string;
  [key: string]: unknown;
}

export async function executeBkashPayment(paymentID: string): Promise<ExecuteBkashPaymentResult> {
  const token = await getBkashToken();
  const res = await fetch(`${BKASH_BASE_URL}/tokenized/checkout/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
      'X-APP-Key': BKASH_APP_KEY,
    },
    body: JSON.stringify({ paymentID }),
  });

  const data = await res.json();
  return data as ExecuteBkashPaymentResult;
}

export async function queryBkashPaymentStatus(
  paymentID: string
): Promise<ExecuteBkashPaymentResult> {
  const token = await getBkashToken();
  const res = await fetch(`${BKASH_BASE_URL}/tokenized/checkout/payment/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
      'X-APP-Key': BKASH_APP_KEY,
    },
    body: JSON.stringify({ paymentID }),
  });

  const data = await res.json();
  return data as ExecuteBkashPaymentResult;
}
