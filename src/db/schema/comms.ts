import {
    pgTable,
    pgEnum,
    text,
    boolean,
    integer,
    numeric,
    jsonb,
    timestamp,
    uuid,
    index,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const smsStatusEnum = pgEnum('sms_status', ['pending', 'sent', 'failed', 'disabled']);
export const emailStatusEnum = pgEnum('email_status', ['sent', 'failed', 'skipped']);
export const activitySeverityEnum = pgEnum('activity_severity', ['critical', 'standard']);

export const smsTemplates = pgTable('sms_templates', {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull().unique(),
    name: text('name').notNull(),
    body: text('body').notNull(),
    availableVariables: jsonb('available_variables').$type<string[]>().notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    updatedByUserId: text('updated_by_user_id').references(() => users.id, {
        onDelete: 'set null',
    }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const smsLogs = pgTable(
    'sms_logs',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        phoneNumber: text('phone_number').notNull(),
        message: text('message').notNull(), // Passwords MUST be masked as ******** before insert
        templateKey: text('template_key'),
        status: smsStatusEnum('status').notNull().default('pending'),
        recipientCount: integer('recipient_count').notNull().default(1),
        costPerUnit: numeric('cost_per_unit', { precision: 5, scale: 2 }).notNull().default('0.36'),
        totalCost: numeric('total_cost', { precision: 10, scale: 2 }).notNull().default('0'),
        apiResponse: jsonb('api_response').$type<Record<string, unknown>>(),
        sentByUserId: text('sent_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('sms_logs_created_idx').on(t.createdAt)]
);

export const emailSettings = pgTable('email_settings', {
    id: uuid('id').defaultRandom().primaryKey(),
    emailType: text('email_type').notNull().unique(),
    name: text('name').notNull(),
    isEnabled: boolean('is_enabled').notNull().default(true),
    subjectTemplate: text('subject_template').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const emailLogs = pgTable(
    'email_logs',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        toEmail: text('to_email').notNull(),
        emailType: text('email_type').notNull(),
        subject: text('subject').notNull(),
        status: emailStatusEnum('status').notNull().default('sent'),
        resendMessageId: text('resend_message_id'),
        error: text('error'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('email_logs_created_idx').on(t.createdAt)]
);

export const activityLogs = pgTable(
    'activity_logs',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        actorUserId: text('actor_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        actionType: text('action_type').notNull(),
        severity: activitySeverityEnum('severity').notNull().default('standard'),
        entityType: text('entity_type'),
        entityId: text('entity_id'),
        metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
        ipAddress: text('ip_address'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('activity_logs_created_idx').on(t.createdAt),
        index('activity_logs_action_idx').on(t.actionType),
    ]
);

export const systemSettings = pgTable('system_settings', {
    id: integer('id').primaryKey().default(1),
    organizationName: text('organization_name').notNull().default('Tumio Parbe'),
    supportWhatsapp: text('support_whatsapp').notNull().default('+880 1841-257770'),
    supportPhoneRaw: text('support_phone_raw').notNull().default('01841257770'),
    smsEnabled: boolean('sms_enabled').notNull().default(true),
    smsRateBdt: numeric('sms_rate_bdt', { precision: 5, scale: 2 }).notNull().default('0.36'),
    defaultMaxDevices: integer('default_max_devices').notNull().default(2),
    maxResourceUploadSizeMb: integer('max_resource_upload_size_mb').notNull().default(5),
    metaPixelId: text('meta_pixel_id'),
    googleAnalyticsId: text('google_analytics_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const googleMeetStatusEnum = pgEnum('google_meet_status', [
    'connected',
    'expired',
    'disconnected',
]);

export const googleMeetTokens = pgTable('google_meet_tokens', {
    id: integer('id').primaryKey().default(1),
    refreshToken: text('refresh_token'),
    accessToken: text('access_token'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    connectedEmail: text('connected_email'),
    status: googleMeetStatusEnum('status').notNull().default('disconnected'),
    lastError: text('last_error'),
    lastAlertSentAt: timestamp('last_alert_sent_at', { withTimezone: true }),
    connectedByUserId: text('connected_by_user_id').references(() => users.id, {
        onDelete: 'set null',
    }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
