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
    uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './auth';
import { students, courses, batches } from './academy';

export const grantTargetTypeEnum = pgEnum('grant_target_type', ['enrollment', 'membership']);
export const grantTypeEnum = pgEnum('access_grant_type', [
    'initial_paid',
    'renewal_paid',
    'emergency_1day',
    'admin_extension',
]);
export const couponScopeEnum = pgEnum('coupon_scope_type', ['all', 'course', 'membership']);

export const enrollments = pgTable(
    'enrollments',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        studentId: uuid('student_id')
            .notNull()
            .references(() => students.id, { onDelete: 'cascade' }),
        batchId: uuid('batch_id')
            .notNull()
            .references(() => batches.id, { onDelete: 'restrict' }),
        courseId: uuid('course_id')
            .notNull()
            .references(() => courses.id, { onDelete: 'restrict' }),
        tuitionFeeOverride: numeric('tuition_fee_override', { precision: 10, scale: 2 }),
        annualFeePaidYear: integer('annual_fee_paid_year'),
        annualFeeWaivedYear: integer('annual_fee_waived_year'),
        accessEndsAt: timestamp('access_ends_at', { withTimezone: true }).notNull(),
        emergencyUsedForCycle: boolean('emergency_used_for_cycle').notNull().default(false),
        emergencyEndsAt: timestamp('emergency_ends_at', { withTimezone: true }),
        pendingDeductionDays: integer('pending_deduction_days').notNull().default(0),
        isActive: boolean('is_active').notNull().default(true),
        enrolledAt: timestamp('enrolled_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('enrollments_student_idx').on(t.studentId),
        index('enrollments_batch_idx').on(t.batchId),
        index('enrollments_access_ends_idx').on(t.accessEndsAt),
        uniqueIndex('enrollments_active_student_course_idx')
            .on(t.studentId, t.courseId)
            .where(sql`${t.isActive} = true`),
    ]
);

export const membershipPlans = pgTable(
    'membership_plans',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        slug: text('slug').notNull().unique(),
        name: text('name').notNull(),
        nameBn: text('name_bn'),
        description: text('description').default(''),
        descriptionBn: text('description_bn'),
        fee: numeric('fee', { precision: 10, scale: 2 }).notNull(),
        allowanceDays: integer('allowance_days').notNull().default(30),
        annualFeeEnabled: boolean('annual_fee_enabled').notNull().default(false),
        annualFeeAmount: numeric('annual_fee_amount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        benefits: jsonb('benefits').$type<string[]>().notNull().default([]),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('membership_plans_slug_idx').on(t.slug)]
);

export const membershipSubscriptions = pgTable(
    'membership_subscriptions',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        studentId: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
        planId: uuid('plan_id')
            .notNull()
            .references(() => membershipPlans.id, { onDelete: 'restrict' }),
        accessEndsAt: timestamp('access_ends_at', { withTimezone: true }).notNull(),
        annualFeePaidYear: integer('annual_fee_paid_year'),
        pendingDeductionDays: integer('pending_deduction_days').notNull().default(0),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('membership_subs_user_idx').on(t.userId)]
);

/**
 * Organized audit ledger recording every paid allowance, emergency 1-day grant,
 * and admin extension so original paid days are always preserved cleanly.
 */
export const accessGrants = pgTable(
    'access_grants',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        targetType: grantTargetTypeEnum('target_type').notNull(),
        enrollmentId: uuid('enrollment_id').references(() => enrollments.id, {
            onDelete: 'cascade',
        }),
        membershipSubId: uuid('membership_sub_id').references(() => membershipSubscriptions.id, {
            onDelete: 'cascade',
        }),
        grantType: grantTypeEnum('grant_type').notNull(),
        nominalDays: integer('nominal_days').notNull(),
        deductedDays: integer('deducted_days').notNull().default(0),
        netDaysAdded: integer('net_days_added').notNull(),
        deductOnNextRenewal: boolean('deduct_on_next_renewal').notNull().default(false),
        previousEndsAt: timestamp('previous_ends_at', { withTimezone: true }),
        newEndsAt: timestamp('new_ends_at', { withTimezone: true }).notNull(),
        paymentId: uuid('payment_id'),
        grantedByUserId: text('granted_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        note: text('note'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('access_grants_enrollment_idx').on(t.enrollmentId)]
);

export const coupons = pgTable(
    'coupons',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        code: varchar('code', { length: 30 }).notNull().unique(),
        description: text('description').default(''),
        offerMessage: text('offer_message').default(''),
        offerMessageBn: text('offer_message_bn'),
        scopeType: couponScopeEnum('scope_type').notNull().default('all'),
        courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
        membershipPlanId: uuid('membership_plan_id').references(() => membershipPlans.id, {
            onDelete: 'cascade',
        }),
        isPublic: boolean('is_public').notNull().default(false),
        admissionFeeDiscount: numeric('admission_fee_discount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        tuitionFeeDiscount: numeric('tuition_fee_discount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        firstCycleDiscount: numeric('first_cycle_discount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        annualFeeDiscount: numeric('annual_fee_discount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        expiresAt: timestamp('expires_at', { withTimezone: true }),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('coupons_code_idx').on(t.code)]
);
