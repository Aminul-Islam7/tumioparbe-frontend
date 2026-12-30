import { eq } from 'drizzle-orm';
import { Resend } from 'resend';
import { db } from '@/db';
import { emailLogs, emailSettings } from '@/db/schema';

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'Tumio Parbe <noreply@tumioparbe.com>';
const SUPPORT_WHATSAPP = '+880 1841-257770';

export type EmailTypeKey =
  | 'account_created'
  | 'password_changed'
  | 'phone_changed'
  | 'session_revoked'
  | 'enrollment_confirmed'
  | 'subscription_renewed'
  | 'emergency_access_activated'
  | 'admin_extension_granted'
  | 'event_ticket_confirmed'
  | 'custom_payment_receipt'
  | 'welcome'
  | 'enrollment_confirmation'
  | 'payment_receipt'
  | 'annual_fee_paid'
  | 'access_extended'
  | 'emergency_access_used'
  | 'class_rescheduled_cancelled'
  | 'new_announcement'
  | 'new_resource_posted'
  | 'membership_activated'
  | 'event_ticket'
  | 'google_meet_token_expired';

export interface SendEmailParams {
  to: string | null | undefined;
  emailType: EmailTypeKey;
  subject?: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

function buildEmailHtml(params: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:24px 0;"><a href="${params.ctaUrl}" style="display:inline-block;background:#f472b6;color:#ffffff;font-weight:600;padding:12px 24px;border-radius:10px;text-decoration:none;">${params.ctaLabel}</a></p>`
      : '';

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#f472b6,#38bdf8);padding:20px 24px;color:#ffffff;">
      <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Tumio Parbe • তুমিও পারবে</div>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 12px 0;font-size:20px;color:#0f172a;">${params.heading}</h2>
      <div style="font-size:14px;line-height:1.65;color:#334155;">
        ${params.bodyHtml}
      </div>
      ${ctaBlock}
    </div>
    <div style="padding:16px 24px;background:#f1f5f9;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.5;color:#64748b;">
      <p style="margin:0 0 6px 0;">
        <strong>Notice:</strong> This email address was provided by a Tumio Parbe account holder and is not pre-verified.
        If you received this email by mistake, please let us know on WhatsApp at
        <a href="https://wa.me/8801841257770" style="color:#0284c7;text-decoration:none;font-weight:600;">${SUPPORT_WHATSAPP}</a>.
      </p>
      <p style="margin:0;">
        এই ইমেইলটি ভুলবশত আপনার কাছে পৌঁছে থাকলে অনুগ্রহ করে আমাদের WhatsApp নম্বরে (${SUPPORT_WHATSAPP}) জানান।
      </p>
    </div>
  </div>
</body>
</html>`.trim();
}

export async function sendTransactionalEmail(params: SendEmailParams): Promise<{
  sent: boolean;
  status: 'sent' | 'failed' | 'skipped';
}> {
  const toEmail = params.to?.trim();
  if (!toEmail || !toEmail.includes('@')) {
    return { sent: false, status: 'skipped' };
  }

  // Respect admin toggle in email_settings
  const [setting] = await db
    .select()
    .from(emailSettings)
    .where(eq(emailSettings.emailType, params.emailType))
    .limit(1);

  if (setting && !setting.isEnabled) {
    await db.insert(emailLogs).values({
      toEmail,
      emailType: params.emailType,
      subject: params.subject || setting.subjectTemplate,
      status: 'skipped',
      error: 'Disabled in admin email settings',
    });
    return { sent: false, status: 'skipped' };
  }

  const subject = params.subject || setting?.subjectTemplate || `Tumio Parbe: ${params.heading}`;
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    await db.insert(emailLogs).values({
      toEmail,
      emailType: params.emailType,
      subject,
      status: 'skipped',
      error: 'RESEND_API_KEY not configured',
    });
    return { sent: false, status: 'skipped' };
  }

  try {
    const resend = new Resend(apiKey);
    const html = buildEmailHtml({
      heading: params.heading,
      bodyHtml: params.bodyHtml,
      ctaLabel: params.ctaLabel,
      ctaUrl: params.ctaUrl,
    });

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [toEmail],
      subject,
      html,
    });

    if (error) {
      await db.insert(emailLogs).values({
        toEmail,
        emailType: params.emailType,
        subject,
        status: 'failed',
        error: error.message || 'Resend API error',
      });
      return { sent: false, status: 'failed' };
    }

    await db.insert(emailLogs).values({
      toEmail,
      emailType: params.emailType,
      subject,
      status: 'sent',
      resendMessageId: data?.id ?? null,
    });

    return { sent: true, status: 'sent' };
  } catch (err) {
    console.error('[email] Resend error:', err);
    await db.insert(emailLogs).values({
      toEmail,
      emailType: params.emailType,
      subject,
      status: 'failed',
      error: 'Unexpected email transport failure',
    });
    return { sent: false, status: 'failed' };
  }
}
