import {
    pgTable,
    pgEnum,
    text,
    varchar,
    boolean,
    integer,
    timestamp,
    uuid,
    index,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['user', 'teacher', 'admin']);
export const accountTypeEnum = pgEnum('account_type', ['parent', 'self']);
export const languageEnum = pgEnum('preferred_language', ['bn', 'en']);
export const otpPurposeEnum = pgEnum('otp_purpose', ['register', 'password_reset']);

/**
 * Better Auth core `user` table extended with Tumio Parbe domain fields.
 * Phone number is the primary login identifier (BD format 01XXXXXXXXX).
 */
export const users = pgTable(
    'users',
    {
        id: text('id').primaryKey(),
        name: text('name').notNull(),
        email: text('email').notNull().unique(),
        emailVerified: boolean('email_verified').notNull().default(false),
        image: text('image'),
        // Tumio Parbe custom fields
        phone: varchar('phone', { length: 15 }).notNull().unique(),
        phoneVerified: boolean('phone_verified').notNull().default(false),
        contactEmail: text('contact_email'), // Optional parent/student email for Resend notifications (unverified)
        district: text('district'),
        facebookProfile: text('facebook_profile'), // Optional
        role: userRoleEnum('role').notNull().default('user'),
        accountType: accountTypeEnum('account_type').notNull().default('parent'),
        maxDevices: integer('max_devices'), // Default 2 for role='user'; null = unlimited for teacher/admin
        preferredLang: languageEnum('preferred_lang').notNull().default('en'),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('users_phone_idx').on(t.phone),
        index('users_role_idx').on(t.role),
    ]
);

/**
 * Better Auth `session` table with parsed deviceLabel for 2-device management.
 */
export const sessions = pgTable(
    'sessions',
    {
        id: text('id').primaryKey(),
        expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
        token: text('token').notNull().unique(),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
        ipAddress: text('ip_address'),
        userAgent: text('user_agent'),
        deviceLabel: text('device_label'),
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
    },
    (t) => [index('sessions_user_id_idx').on(t.userId)]
);

/**
 * Better Auth `account` table (stores credential password hash).
 */
export const accounts = pgTable(
    'accounts',
    {
        id: text('id').primaryKey(),
        accountId: text('account_id').notNull(),
        providerId: text('provider_id').notNull(),
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        accessToken: text('access_token'),
        refreshToken: text('refresh_token'),
        idToken: text('id_token'),
        accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
        refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
        scope: text('scope'),
        password: text('password'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('accounts_user_id_idx').on(t.userId)]
);

/**
 * Better Auth `verification` table.
 */
export const verifications = pgTable('verifications', {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

/**
 * SMS OTP codes for phone verification at signup and forgot-password.
 */
export const otpCodes = pgTable(
    'otp_codes',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        phone: varchar('phone', { length: 15 }).notNull(),
        purpose: otpPurposeEnum('purpose').notNull(),
        codeHash: text('code_hash').notNull(),
        attempts: integer('attempts').notNull().default(0),
        expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
        verifiedAt: timestamp('verified_at', { withTimezone: true }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('otp_codes_phone_purpose_idx').on(t.phone, t.purpose)]
);

/**
 * Admin-generated one-time password reset link tokens.
 */
export const passwordResetTokens = pgTable(
    'password_reset_tokens',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        tokenHash: text('token_hash').notNull().unique(),
        createdByAdminId: text('created_by_admin_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
        usedAt: timestamp('used_at', { withTimezone: true }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('password_reset_tokens_user_idx').on(t.userId)]
);
