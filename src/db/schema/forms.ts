import {
    pgTable,
    pgEnum,
    text,
    varchar,
    boolean,
    integer,
    numeric,
    jsonb,
    timestamp,
    uuid,
    index,
} from 'drizzle-orm/pg-core';
import { users } from './auth';
import { payments } from './payments';

export const formTypeEnum = pgEnum('form_type', [
    'event',
    'one_time_class',
    'registration',
    'survey',
]);
export const formAuthModeEnum = pgEnum('form_auth_mode', ['public', 'optional', 'required']);
export const formFieldTypeEnum = pgEnum('form_field_type', [
    'short_text',
    'long_text',
    'number',
    'phone',
    'email',
    'date',
    'time',
    'datetime',
    'select',
    'multi_select',
    'radio',
    'checkbox',
    'file_upload',
    'rating',
    'url',
    'section_header',
    'info_block',
]);
export const formSubmissionStatusEnum = pgEnum('form_submission_status', [
    'pending_payment',
    'confirmed',
    'cancelled',
]);

export interface FormFieldOption {
    value: string;
    label: string;
    labelBn?: string;
}

export interface FormFieldValidation {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    regex?: string;
    regexMessage?: string;
    allowedMimeTypes?: string[];
    maxFileSizeMb?: number;
}

export interface FormFieldCondition {
    showIfFieldKey: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'is_not_empty';
    value?: string;
}

export const forms = pgTable(
    'forms',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        slug: text('slug').notNull().unique(),
        title: text('title').notNull(),
        titleBn: text('title_bn'),
        description: text('description'),
        bannerR2Key: text('banner_r2_key'),
        formType: formTypeEnum('form_type').notNull().default('event'),
        authMode: formAuthModeEnum('auth_mode').notNull().default('public'),
        isPaid: boolean('is_paid').notNull().default(false),
        feeAmount: numeric('fee_amount', { precision: 10, scale: 2 }).notNull().default('0'),
        ticketingEnabled: boolean('ticketing_enabled').notNull().default(false),
        ticketPrefix: varchar('ticket_prefix', { length: 10 }).notNull().default('TKT'),
        eventDateTime: timestamp('event_date_time', { withTimezone: true }),
        eventLocationOrLink: text('event_location_or_link'),
        maxSubmissions: integer('max_submissions'),
        opensAt: timestamp('opens_at', { withTimezone: true }),
        closesAt: timestamp('closes_at', { withTimezone: true }),
        smsConfirmationEnabled: boolean('sms_confirmation_enabled').notNull().default(false),
        smsConfirmationTemplate: text('sms_confirmation_template'),
        emailConfirmationEnabled: boolean('email_confirmation_enabled').notNull().default(false),
        emailConfirmationSubject: text('email_confirmation_subject'),
        emailConfirmationBody: text('email_confirmation_body'),
        phoneFieldKey: text('phone_field_key'),
        emailFieldKey: text('email_field_key'),
        nameFieldKey: text('name_field_key'),
        isActive: boolean('is_active').notNull().default(true),
        createdByUserId: text('created_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('forms_slug_idx').on(t.slug)]
);

export const formFields = pgTable(
    'form_fields',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        formId: uuid('form_id')
            .notNull()
            .references(() => forms.id, { onDelete: 'cascade' }),
        fieldKey: text('field_key').notNull(),
        label: text('label').notNull(),
        labelBn: text('label_bn'),
        helpText: text('help_text'),
        fieldType: formFieldTypeEnum('field_type').notNull(),
        isRequired: boolean('is_required').notNull().default(false),
        options: jsonb('options').$type<FormFieldOption[]>(),
        validationRules: jsonb('validation_rules').$type<FormFieldValidation>(),
        conditionalLogic: jsonb('conditional_logic').$type<FormFieldCondition>(),
        sortOrder: integer('sort_order').notNull().default(0),
    },
    (t) => [index('form_fields_form_idx').on(t.formId)]
);

export const formSubmissions = pgTable(
    'form_submissions',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        formId: uuid('form_id')
            .notNull()
            .references(() => forms.id, { onDelete: 'cascade' }),
        userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
        status: formSubmissionStatusEnum('status').notNull().default('confirmed'),
        answers: jsonb('answers').$type<Record<string, unknown>>().notNull(),
        paymentId: uuid('payment_id').references(() => payments.id, { onDelete: 'set null' }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('form_submissions_form_idx').on(t.formId)]
);

export const eventTickets = pgTable(
    'event_tickets',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        submissionId: uuid('submission_id')
            .notNull()
            .unique()
            .references(() => formSubmissions.id, { onDelete: 'cascade' }),
        formId: uuid('form_id')
            .notNull()
            .references(() => forms.id, { onDelete: 'cascade' }),
        ticketCode: text('ticket_code').notNull().unique(),
        attendeeName: text('attendee_name').notNull(),
        attendeePhone: text('attendee_phone'),
        attendeeEmail: text('attendee_email'),
        checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
        checkedInByUserId: text('checked_in_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('event_tickets_code_idx').on(t.ticketCode),
        index('event_tickets_form_idx').on(t.formId),
    ]
);
