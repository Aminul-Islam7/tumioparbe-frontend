import {
    pgTable,
    pgEnum,
    text,
    boolean,
    integer,
    bigint,
    date,
    timestamp,
    uuid,
    index,
    uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './auth';
import { students, courses, batches, batchSchedules } from './academy';
import { enrollments } from './subscriptions';

export const classSessionStatusEnum = pgEnum('class_session_status', [
    'scheduled',
    'starting',
    'live',
    'ended',
    'cancelled',
]);
export const attendanceStatusEnum = pgEnum('attendance_status', [
    'present',
    'late',
    'absent',
    'excused',
]);
export const attendanceSourceEnum = pgEnum('attendance_source', ['auto', 'manual']);
export const resourceScopeModeEnum = pgEnum('resource_scope_mode', [
    'dynamic_all',
    'snapshot_current',
]);
export const resourceMediaTypeEnum = pgEnum('resource_media_type', [
    'audio',
    'video',
    'image',
    'pdf',
    'file',
    'external_link',
]);
export const resourceGrantTargetEnum = pgEnum('resource_grant_target', [
    'course',
    'batch',
    'student',
]);

export const classSessions = pgTable(
    'class_sessions',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        batchId: uuid('batch_id')
            .notNull()
            .references(() => batches.id, { onDelete: 'cascade' }),
        scheduleId: uuid('schedule_id').references(() => batchSchedules.id, {
            onDelete: 'set null',
        }),
        sessionDate: date('session_date').notNull(),
        scheduledStartAt: timestamp('scheduled_start_at', { withTimezone: true }).notNull(),
        scheduledEndAt: timestamp('scheduled_end_at', { withTimezone: true }).notNull(),
        rescheduledStartAt: timestamp('rescheduled_start_at', { withTimezone: true }),
        rescheduledEndAt: timestamp('rescheduled_end_at', { withTimezone: true }),
        status: classSessionStatusEnum('status').notNull().default('scheduled'),
        isExtraClass: boolean('is_extra_class').notNull().default(false),
        meetSpaceName: text('meet_space_name'),
        meetUrl: text('meet_url'),
        meetActiveSeen: boolean('meet_active_seen').notNull().default(false),
        lastMeetCheckAt: timestamp('last_meet_check_at', { withTimezone: true }),
        startedAt: timestamp('started_at', { withTimezone: true }),
        endedAt: timestamp('ended_at', { withTimezone: true }),
        cancelReason: text('cancel_reason'),
        createdByUserId: text('created_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        index('class_sessions_batch_date_idx').on(t.batchId, t.sessionDate),
        index('class_sessions_status_idx').on(t.status),
        uniqueIndex('class_sessions_unique_scheduled_idx')
            .on(t.batchId, t.scheduleId, t.sessionDate)
            .where(sql`${t.scheduleId} IS NOT NULL`),
    ]
);

export const attendanceRecords = pgTable(
    'attendance_records',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        sessionId: uuid('session_id')
            .notNull()
            .references(() => classSessions.id, { onDelete: 'cascade' }),
        enrollmentId: uuid('enrollment_id')
            .notNull()
            .references(() => enrollments.id, { onDelete: 'cascade' }),
        studentId: uuid('student_id')
            .notNull()
            .references(() => students.id, { onDelete: 'cascade' }),
        status: attendanceStatusEnum('status').notNull().default('present'),
        firstJoinedAt: timestamp('first_joined_at', { withTimezone: true }),
        source: attendanceSourceEnum('source').notNull().default('auto'),
        updatedByUserId: text('updated_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        note: text('note'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        uniqueIndex('attendance_session_student_idx').on(t.sessionId, t.studentId),
        index('attendance_enrollment_idx').on(t.enrollmentId),
    ]
);

export const announcements = pgTable(
    'announcements',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        courseId: uuid('course_id')
            .notNull()
            .references(() => courses.id, { onDelete: 'cascade' }),
        batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'cascade' }),
        sessionId: uuid('session_id').references(() => classSessions.id, {
            onDelete: 'set null',
        }),
        title: text('title').notNull(),
        body: text('body').notNull(),
        isPinned: boolean('is_pinned').notNull().default(false),
        createdByUserId: text('created_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('announcements_course_batch_idx').on(t.courseId, t.batchId)]
);

export const resources = pgTable(
    'resources',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        courseId: uuid('course_id')
            .notNull()
            .references(() => courses.id, { onDelete: 'cascade' }),
        title: text('title').notNull(),
        description: text('description'),
        allowDownload: boolean('allow_download').notNull().default(false),
        enrollmentScopeMode: resourceScopeModeEnum('enrollment_scope_mode').notNull(),
        publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
        createdByUserId: text('created_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('resources_course_idx').on(t.courseId)]
);

export const resourceAttachments = pgTable(
    'resource_attachments',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        resourceId: uuid('resource_id')
            .notNull()
            .references(() => resources.id, { onDelete: 'cascade' }),
        mediaType: resourceMediaTypeEnum('media_type').notNull(),
        fileName: text('file_name').notNull(),
        mimeType: text('mime_type'),
        fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }),
        r2Key: text('r2_key'),
        externalUrl: text('external_url'),
        durationSeconds: integer('duration_seconds'),
        allowDownload: boolean('allow_download').notNull().default(false),
        sortOrder: integer('sort_order').notNull().default(0),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('resource_attachments_resource_idx').on(t.resourceId)]
);

export const resourceGrants = pgTable(
    'resource_grants',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        resourceId: uuid('resource_id')
            .notNull()
            .references(() => resources.id, { onDelete: 'cascade' }),
        targetType: resourceGrantTargetEnum('target_type').notNull(),
        courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
        batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'cascade' }),
        studentId: uuid('student_id').references(() => students.id, { onDelete: 'cascade' }),
        grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
        grantedByUserId: text('granted_by_user_id').references(() => users.id, {
            onDelete: 'set null',
        }),
        isRevoked: boolean('is_revoked').notNull().default(false),
        revokedAt: timestamp('revoked_at', { withTimezone: true }),
    },
    (t) => [
        index('resource_grants_resource_idx').on(t.resourceId),
        index('resource_grants_batch_idx').on(t.batchId),
        index('resource_grants_student_idx').on(t.studentId),
    ]
);

/**
 * Snapshot visibility rows when a resource uses `enrollmentScopeMode = 'snapshot_current'`.
 * Also stores each student's exact `grantedAt` timestamp (e.g., when Sync Newcomers is clicked).
 */
export const resourceStudentSnapshots = pgTable(
    'resource_student_snapshots',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        resourceId: uuid('resource_id')
            .notNull()
            .references(() => resources.id, { onDelete: 'cascade' }),
        studentId: uuid('student_id')
            .notNull()
            .references(() => students.id, { onDelete: 'cascade' }),
        grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
        isRevoked: boolean('is_revoked').notNull().default(false),
    },
    (t) => [
        uniqueIndex('resource_student_snapshots_unique_idx').on(t.resourceId, t.studentId),
        index('resource_student_snapshots_student_idx').on(t.studentId),
    ]
);
