import 'dotenv/config';
import crypto from 'crypto';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { db } from './index';
import {
    users,
    accounts,
    smsTemplates,
    emailSettings,
    systemSettings,
} from './schema';

const DEFAULT_SMS_TEMPLATES = [
    {
        key: 'signup_otp',
        name: 'Registration OTP',
        body: 'Tumio Parbe OTP: {otp}. Valid for 10 mins. Do not share this code.',
        availableVariables: ['otp'],
    },
    {
        key: 'password_reset_otp',
        name: 'Password Reset OTP',
        body: 'Tumio Parbe password reset OTP: {otp}. Valid for 10 mins.',
        availableVariables: ['otp'],
    },
    {
        key: 'account_created',
        name: 'Account Created Welcome',
        body: 'Dear Parent,\nYour account has been created.\nPhone: {phone}\nPassword: {password}\nLogin here: tumioparbe.com/dashboard\nThank you,\nTumio Parbe',
        availableVariables: ['phone', 'password', 'name'],
    },
    {
        key: 'password_changed',
        name: 'Password Changed Alert',
        body: 'Dear Parent,\nYour Tumio Parbe password has been changed.\nNew Password: {password}\nIf this wasn\'t you, contact {support_phone} immediately.\nThank you,\nTumio Parbe',
        availableVariables: ['password', 'support_phone'],
    },
    {
        key: 'admin_reset_link',
        name: 'Admin Password Reset Link',
        body: 'Dear Parent,\nClick on this link to reset your password: {reset_url}\nThank you,\nTumio Parbe',
        availableVariables: ['reset_url'],
    },
    {
        key: 'phone_changed_old',
        name: 'Phone Number Changed (Old Number Alert)',
        body: 'Dear Parent,\nYour account phone number has been changed by an admin.\nIf this wasn\'t you, contact our support at {support_phone} immediately.\nThank you,\nTumio Parbe',
        availableVariables: ['support_phone'],
    },
    {
        key: 'phone_changed_new',
        name: 'Phone Number Updated (New Number Notice)',
        body: 'Dear Parent,\nYour account phone number has been updated.\nUse this number to log in to your portal at tumioparbe.com/dashboard\nIf this wasn\'t you, contact our support at {support_whatsapp} immediately.\nThank you,\nTumio Parbe',
        availableVariables: ['support_whatsapp'],
    },
    {
        key: 'event_ticket_confirmed',
        name: 'Event / Workshop Ticket Confirmation',
        body: 'Tumio Parbe: Registration confirmed for {event_title}! Ticket: {ticket_code}. View: {ticket_url}',
        availableVariables: ['event_title', 'ticket_code', 'ticket_url'],
    },
];

const DEFAULT_EMAIL_SETTINGS = [
    {
        emailType: 'account_created',
        name: 'Account Created Welcome',
        isEnabled: true,
        subjectTemplate: 'Welcome to Tumio Parbe!',
    },
    {
        emailType: 'password_changed',
        name: 'Password Changed Security Alert',
        isEnabled: true,
        subjectTemplate: 'Security Alert: Your Tumio Parbe password was changed',
    },
    {
        emailType: 'phone_changed',
        name: 'Phone Number Updated Security Alert',
        isEnabled: true,
        subjectTemplate: 'Security Alert: Your Tumio Parbe phone number was updated',
    },
    {
        emailType: 'session_revoked',
        name: 'Other Devices Signed Out Alert',
        isEnabled: true,
        subjectTemplate: 'Security Notice: New device login on Tumio Parbe',
    },
    {
        emailType: 'enrollment_confirmed',
        name: 'Course Enrollment Confirmed & Receipt',
        isEnabled: true,
        subjectTemplate: 'Enrollment Confirmed — Tumio Parbe Receipt #{receipt_number}',
    },
    {
        emailType: 'subscription_renewed',
        name: 'Subscription Renewed & Receipt',
        isEnabled: true,
        subjectTemplate: 'Subscription Renewed — Tumio Parbe Receipt #{receipt_number}',
    },
    {
        emailType: 'emergency_access_activated',
        name: 'Emergency 1-Day Access Activated',
        isEnabled: true,
        subjectTemplate: 'Emergency 24-Hour Classroom Access Activated — Tumio Parbe',
    },
    {
        emailType: 'admin_extension_granted',
        name: 'Admin Access Extension Notice',
        isEnabled: true,
        subjectTemplate: 'Classroom Access Extended — Tumio Parbe',
    },
    {
        emailType: 'event_ticket_confirmed',
        name: 'Event / Workshop Registration & Ticket',
        isEnabled: true,
        subjectTemplate: 'Confirmed: {event_title} — Ticket {ticket_code}',
    },
    {
        emailType: 'custom_payment_receipt',
        name: 'Custom Payment Receipt',
        isEnabled: true,
        subjectTemplate: 'Payment Receipt #{receipt_number} — Tumio Parbe',
    },
    {
        emailType: 'new_resource_posted',
        name: 'New Classroom Resource Posted (Off by default to save Resend daily quota)',
        isEnabled: false,
        subjectTemplate: 'New Resource Posted in {course_name} — Tumio Parbe',
    },
];

async function seed() {
    console.log('Seeding Tumio Parbe database...');

    await db
        .insert(systemSettings)
        .values({
            id: 1,
            organizationName: 'Tumio Parbe',
            supportWhatsapp: '+880 1841-257770',
            supportPhoneRaw: '01841257770',
            smsEnabled: true,
            smsRateBdt: '0.36',
            defaultMaxDevices: 2,
        })
        .onConflictDoNothing();

    for (const tpl of DEFAULT_SMS_TEMPLATES) {
        await db.insert(smsTemplates).values(tpl).onConflictDoNothing();
    }

    for (const em of DEFAULT_EMAIL_SETTINGS) {
        await db.insert(emailSettings).values(em).onConflictDoNothing();
    }

    // Seed initial admin if not present
    const adminPhone = process.env.SEED_ADMIN_PHONE || '01841257770';
    const adminName = process.env.SEED_ADMIN_NAME || 'Tumio Parbe Admin';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@tumioparbe.com';

    const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, adminPhone))
        .limit(1);

    if (existing.length === 0) {
        const userId = crypto.randomUUID();
        const passwordHash = await hashPassword(adminPassword);
        await db.insert(users).values({
            id: userId,
            name: adminName,
            phone: adminPhone,
            phoneVerified: true,
            email: `${adminPhone}@phone.tumioparbe.com`,
            contactEmail: adminEmail,
            emailVerified: true,
            role: 'admin',
            accountType: 'self',
            maxDevices: null,
            preferredLang: 'en',
            isActive: true,
        });
        await db.insert(accounts).values({
            id: crypto.randomUUID(),
            accountId: userId,
            providerId: 'credential',
            userId,
            password: passwordHash,
        });
        console.log(`Seeded initial admin account: ${adminPhone}`);
    } else {
        console.log(`Admin account ${adminPhone} already exists.`);
    }

    console.log('Seed complete!');
    process.exit(0);
}

seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
