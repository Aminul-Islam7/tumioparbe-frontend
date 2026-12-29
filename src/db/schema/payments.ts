import {
    pgTable,
    pgEnum,
    text,
    varchar,
    integer,
    numeric,
    jsonb,
    timestamp,
    uuid,
    index,
} from 'drizzle-orm/pg-core';
import { users } from './auth';
import { coupons } from './subscriptions';

export const paymentPurposeEnum = pgEnum('payment_purpose', [
    'course_enrollment',
    'course_renewal',
    'membership',
    'form_submission',
    'custom_payment',
]);
export const paymentMethodEnum = pgEnum('payment_method', [
    'bkash',
    'manual_cash',
    'manual_bkash',
    'manual_bank',
]);
export const paymentStatusEnum = pgEnum('payment_status', [
    'initiated',
    'completed',
    'failed',
    'cancelled',
    'refunded',
]);
export const paymentItemTypeEnum = pgEnum('payment_item_type', [
    'admission_fee',
    'tuition_allowance',
    'annual_platform_fee',
    'membership_fee',
    'event_fee',
    'custom_fee',
    'coupon_discount',
]);

export const payments = pgTable(
    'payments',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        receiptNumber: text('receipt_number').notNull().unique(),
        userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
        payerName: text('payer_name').notNull(),
        payerPhone: varchar('payer_phone', { length: 20 }).notNull(),
        payerEmail: text('payer_email'),
        purpose: paymentPurposeEnum('purpose').notNull(),
        method: paymentMethodEnum('method').notNull().default('bkash'),
        status: paymentStatusEnum('status').notNull().default('initiated'),
        subtotalAmount: numeric('subtotal_amount', { precision: 10, scale: 2 }).notNull(),
        discountAmount: numeric('discount_amount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
        couponId: uuid('coupon_id').references(() => coupons.id, { onDelete: 'set null' }),
        bkashPaymentId: text('bkash_payment_id').unique(),
        bkashTrxId: text('bkash_trx_id').unique(),
        merchantInvoiceNumber: text('merchant_invoice_number').notNull().unique(),
        payerReference: text('payer_reference'),
        bkashCreateTime: timestamp('bkash_create_time', { withTimezone: true }),
        bkashExecuteTime: timestamp('bkash_execute_time', { withTimezone: true }),
        intentPayload: jsonb('intent_payload').$type<Record<string, unknown>>().notNull(),
        fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
        customNote: text('custom_note'),
        recordedByAdminId: text('recorded_by_admin_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('payments_user_idx').on(t.userId),
        index('payments_status_idx').on(t.status),
        index('payments_bkash_id_idx').on(t.bkashPaymentId),
    ]
);

export const paymentItems = pgTable(
    'payment_items',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        paymentId: uuid('payment_id')
            .notNull()
            .references(() => payments.id, { onDelete: 'cascade' }),
        itemType: paymentItemTypeEnum('item_type').notNull(),
        label: text('label').notNull(),
        labelBn: text('label_bn').notNull(),
        amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
        metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    },
    (t) => [index('payment_items_payment_idx').on(t.paymentId)]
);

export const paymentEvents = pgTable(
    'payment_events',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        paymentId: uuid('payment_id')
            .notNull()
            .references(() => payments.id, { onDelete: 'cascade' }),
        eventType: text('event_type').notNull(),
        payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('payment_events_payment_idx').on(t.paymentId)]
);

export const bkashTokens = pgTable('bkash_tokens', {
    id: integer('id').primaryKey().default(1),
    idToken: text('id_token').notNull(),
    refreshToken: text('refresh_token'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
