import {
    pgTable,
    pgEnum,
    text,
    varchar,
    boolean,
    integer,
    numeric,
    date,
    timestamp,
    uuid,
    index,
    uniqueIndex,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const audienceTypeEnum = pgEnum('course_audience_type', [
    'kids',
    'teens_adults',
    'all',
]);

/**
 * Learners (children under a Parent account, or a hidden `isSelf=true` profile for Adult/Teen self-learners).
 */
export const students = pgTable(
    'students',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        parentId: text('parent_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        isSelf: boolean('is_self').notNull().default(false),
        name: text('name').notNull(),
        dateOfBirth: date('date_of_birth'),
        school: text('school'),
        currentClass: text('current_class'),
        fatherName: text('father_name'),
        motherName: text('mother_name'),
        avatarColor: varchar('avatar_color', { length: 30 }).notNull().default('bubblegum'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('students_parent_idx').on(t.parentId)]
);

export const courses = pgTable(
    'courses',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        slug: text('slug').notNull().unique(),
        name: text('name').notNull(),
        nameBn: text('name_bn'),
        description: text('description').default(''),
        descriptionBn: text('description_bn'),
        imageR2Key: text('image_r2_key'),
        admissionFee: numeric('admission_fee', { precision: 10, scale: 2 }).notNull().default('0'),
        tuitionFee: numeric('tuition_fee', { precision: 10, scale: 2 }).notNull(),
        allowanceDays: integer('allowance_days').notNull().default(30),
        annualFeeEnabled: boolean('annual_fee_enabled').notNull().default(false),
        annualFeeAmount: numeric('annual_fee_amount', { precision: 10, scale: 2 })
            .notNull()
            .default('0'),
        audienceType: audienceTypeEnum('audience_type').notNull().default('kids'),
        featuredCouponId: uuid('featured_coupon_id'),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('courses_slug_idx').on(t.slug), index('courses_active_idx').on(t.isActive)]
);

export const batches = pgTable(
    'batches',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        courseId: uuid('course_id')
            .notNull()
            .references(() => courses.id, { onDelete: 'cascade' }),
        name: text('name').notNull(),
        timingDisplay: text('timing_display').notNull().default(''),
        whatsappGroupLink: text('whatsapp_group_link'),
        fallbackClassLink: text('fallback_class_link'),
        tuitionFeeOverride: numeric('tuition_fee_override', { precision: 10, scale: 2 }),
        allowanceDaysOverride: integer('allowance_days_override'),
        annualFeeEnabledOverride: boolean('annual_fee_enabled_override'),
        annualFeeAmountOverride: numeric('annual_fee_amount_override', {
            precision: 10,
            scale: 2,
        }),
        isVisible: boolean('is_visible').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('batches_course_idx').on(t.courseId)]
);

/**
 * Structured weekly class schedule (times stored in 24h HH:MM Asia/Dhaka BST).
 * Used to auto-generate Google Meet links 10 minutes before start.
 */
export const batchSchedules = pgTable(
    'batch_schedules',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        batchId: uuid('batch_id')
            .notNull()
            .references(() => batches.id, { onDelete: 'cascade' }),
        dayOfWeek: integer('day_of_week').notNull(), // 0 = Sun ... 6 = Sat
        startTime: varchar('start_time', { length: 5 }).notNull(), // e.g., "17:00"
        endTime: varchar('end_time', { length: 5 }).notNull(), // e.g., "18:00"
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('batch_schedules_batch_idx').on(t.batchId)]
);

/**
 * Scoped teacher assignments (either whole course if batchId is null, or a specific batch).
 */
export const teacherAssignments = pgTable(
    'teacher_assignments',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        teacherId: text('teacher_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        courseId: uuid('course_id')
            .notNull()
            .references(() => courses.id, { onDelete: 'cascade' }),
        batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'cascade' }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('teacher_assignments_teacher_idx').on(t.teacherId),
        uniqueIndex('teacher_assignments_unique_idx').on(t.teacherId, t.courseId, t.batchId),
    ]
);
