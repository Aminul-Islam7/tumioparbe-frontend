import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { smsLogs, smsTemplates, systemSettings } from '@/db/schema';

const GREENWEB_API_URL = 'http://api.greenweb.com.bd/api.php?json';
const DEFAULT_COST_PER_UNIT = 0.36;

export interface SendSmsOptions {
  to: string | string[];
  message?: string;
  templateKey?: string;
  fallbackMessage?: string;
  variables?: Record<string, string | number>;
  /**
   * Any sensitive strings (e.g., plaintext passwords) sent in the actual SMS payload
   * that MUST be masked as ******** before saving to sms_logs.
   */
  maskSecrets?: string[];
  sentByUserId?: string | null;
}

export interface SendSmsResult {
  success: boolean;
  status: 'sent' | 'failed' | 'disabled';
  error?: string;
}

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return digits.slice(2);
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

function interpolateTemplate(
  body: string,
  variables: Record<string, string | number> = {}
): string {
  return body
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
      const val = variables[key];
      return val !== undefined && val !== null ? String(val) : '';
    })
    .replace(/\{\s*([a-zA-Z0-9_]+)\s*\}/g, (_, key: string) => {
      const val = variables[key];
      return val !== undefined && val !== null ? String(val) : '';
    });
}

function maskMessageForLog(message: string, secrets: string[] = []): string {
  let masked = message;
  for (const secret of secrets) {
    if (secret && secret.length > 0) {
      masked = masked.split(secret).join('********');
    }
  }
  return masked;
}

function estimateSmsParts(text: string): number {
  const isUnicode = /[^\x00-\x7F]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  if (text.length <= singleLimit) return 1;
  return Math.ceil(text.length / multiLimit);
}

export async function sendSms(options: SendSmsOptions): Promise<SendSmsResult> {
  const recipients = (Array.isArray(options.to) ? options.to : [options.to])
    .map(normalizeBdPhone)
    .filter((p) => /^01[3-9]\d{8}$/.test(p));

  if (recipients.length === 0) {
    return { success: false, status: 'failed', error: 'No valid BD phone number provided.' };
  }

  const [settings] = await db.select().from(systemSettings).limit(1);
  const envSmsDisabled = process.env.SMS_ENABLED?.trim().toLowerCase() === 'false';
  const smsEnabled = !envSmsDisabled && (settings ? settings.smsEnabled : true);
  const costPerUnit = settings
    ? Number(settings.smsRateBdt) || DEFAULT_COST_PER_UNIT
    : DEFAULT_COST_PER_UNIT;

  let finalMessage = options.message ?? '';
  if (!finalMessage && options.templateKey) {
    const [tpl] = await db
      .select()
      .from(smsTemplates)
      .where(eq(smsTemplates.key, options.templateKey))
      .limit(1);

    if (tpl && tpl.isActive) {
      finalMessage = interpolateTemplate(tpl.body, options.variables);
    } else if (options.fallbackMessage) {
      finalMessage = interpolateTemplate(options.fallbackMessage, options.variables);
    } else {
      return { success: false, status: 'disabled', error: 'SMS template is inactive or missing.' };
    }
  }

  if (!finalMessage.trim()) {
    return { success: false, status: 'failed', error: 'SMS message body is empty.' };
  }

  const loggedMessage = maskMessageForLog(finalMessage, options.maskSecrets);
  const parts = estimateSmsParts(finalMessage);
  const totalCost = (recipients.length * parts * costPerUnit).toFixed(2);
  const phoneSummary = recipients.join(',');

  const token = (process.env.GREENWEB_API_TOKEN || '').trim();
  if (!smsEnabled || !token) {
    await db.insert(smsLogs).values({
      phoneNumber: phoneSummary,
      message: loggedMessage,
      templateKey: options.templateKey ?? null,
      status: 'disabled',
      recipientCount: recipients.length,
      costPerUnit: costPerUnit.toFixed(2),
      totalCost: '0.00',
      apiResponse: {
        reason: !smsEnabled ? 'sms_disabled' : 'missing_greenweb_token',
      },
      sentByUserId: options.sentByUserId ?? null,
    });
    return {
      success: false,
      status: 'disabled',
      error: !smsEnabled ? 'SMS is currently disabled.' : 'SMS gateway is not configured.',
    };
  }

  try {
    const body = new URLSearchParams({
      token,
      to: phoneSummary,
      message: finalMessage,
    });

    const response = await fetch(GREENWEB_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    const rawText = await response.text();
    let parsed: Record<string, unknown> = { raw: rawText };
    try {
      const json = JSON.parse(rawText);
      parsed = Array.isArray(json) ? { results: json } : json;
    } catch {
      // keep raw text
    }

    const ok =
      response.ok &&
      !rawText.toLowerCase().includes('invalid') &&
      !rawText.toLowerCase().includes('error');

    await db.insert(smsLogs).values({
      phoneNumber: phoneSummary,
      message: loggedMessage,
      templateKey: options.templateKey ?? null,
      status: ok ? 'sent' : 'failed',
      recipientCount: recipients.length,
      costPerUnit: costPerUnit.toFixed(2),
      totalCost: ok ? totalCost : '0.00',
      apiResponse: parsed,
      sentByUserId: options.sentByUserId ?? null,
    });

    return {
      success: ok,
      status: ok ? 'sent' : 'failed',
      error: ok ? undefined : 'SMS delivery failed.',
    };
  } catch (err) {
    console.error('[sms] Greenweb request error:', err);
    await db.insert(smsLogs).values({
      phoneNumber: phoneSummary,
      message: loggedMessage,
      templateKey: options.templateKey ?? null,
      status: 'failed',
      recipientCount: recipients.length,
      costPerUnit: costPerUnit.toFixed(2),
      totalCost: '0.00',
      apiResponse: { error: 'network_error' },
      sentByUserId: options.sentByUserId ?? null,
    });
    return { success: false, status: 'failed', error: 'SMS gateway connection failed.' };
  }
}
