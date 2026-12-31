import { z } from 'zod';

export const studentSchema = z.object({
  name: z.string().trim().min(2, 'Student name is required.').max(100),
  dateOfBirth: z
    .string()
    .trim()
    .min(1, 'Date of birth is required.')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth.'),
  school: z.string().trim().max(150).optional().or(z.literal('')),
  currentClass: z.string().trim().max(50).optional().or(z.literal('')),
  fatherName: z.string().trim().max(100).optional().or(z.literal('')),
  motherName: z.string().trim().max(100).optional().or(z.literal('')),
  avatarColor: z.string().max(30).optional(),
});

export const courseSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  name: z.string().trim().min(2).max(150),
  nameBn: z.string().trim().max(150).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  descriptionBn: z.string().trim().max(2000).optional().or(z.literal('')),
  admissionFee: z.coerce.number().min(0),
  tuitionFee: z.coerce.number().min(0),
  allowanceDays: z.coerce.number().int().min(1).max(365),
  annualFeeEnabled: z.boolean(),
  annualFeeAmount: z.coerce.number().min(0),
  audienceType: z.enum(['kids', 'teens_adults', 'all']),
  featuredCouponId: z.string().uuid().nullable().optional(),
  isActive: z.boolean(),
});

export const batchSchema = z.object({
  courseId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  timingDisplay: z.string().trim().max(200).optional().or(z.literal('')),
  whatsappGroupLink: z.string().trim().url().optional().or(z.literal('')),
  fallbackClassLink: z.string().trim().url().optional().or(z.literal('')),
  tuitionFeeOverride: z.coerce.number().min(0).nullable().optional(),
  allowanceDaysOverride: z.coerce.number().int().min(1).max(365).nullable().optional(),
  annualFeeEnabledOverride: z.boolean().nullable().optional(),
  annualFeeAmountOverride: z.coerce.number().min(0).nullable().optional(),
  isVisible: z.boolean(),
  schedules: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
      })
    )
    .optional(),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((s) => s.toUpperCase()),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  offerMessage: z.string().trim().max(300).optional().or(z.literal('')),
  offerMessageBn: z.string().trim().max(300).optional().or(z.literal('')),
  scopeType: z.enum(['all', 'course', 'membership']),
  courseId: z.string().uuid().nullable().optional(),
  membershipPlanId: z.string().uuid().nullable().optional(),
  isPublic: z.boolean(),
  admissionFeeDiscount: z.coerce.number().min(0),
  tuitionFeeDiscount: z.coerce.number().min(0),
  firstCycleDiscount: z.coerce.number().min(0),
  annualFeeDiscount: z.coerce.number().min(0),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean(),
});

export const initiateEnrollmentPaymentSchema = z.object({
  studentId: z.string().uuid(),
  courseId: z.string().uuid(),
  batchId: z.string().uuid(),
  couponCode: z.string().trim().optional(),
});

export const initiateRenewalPaymentSchema = z.object({
  enrollmentId: z.string().uuid(),
  couponCode: z.string().trim().optional(),
});

export const adminExtendAccessSchema = z.object({
  days: z.coerce.number().int().min(1).max(365),
  deductOnNextRenewal: z.boolean(),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const adminTransferBatchSchema = z.object({
  targetBatchId: z.string().uuid(),
  preserveOriginalTuitionFee: z.boolean(),
});

export const manualPaymentSchema = z.object({
  userId: z.string().optional(),
  payerName: z.string().trim().min(2),
  payerPhone: z.string().trim().min(10),
  payerEmail: z.string().trim().email().optional().or(z.literal('')),
  purpose: z.enum([
    'course_enrollment',
    'course_renewal',
    'membership',
    'form_submission',
    'custom_payment',
  ]),
  method: z.enum(['manual_cash', 'manual_bkash', 'manual_bank']),
  amount: z.coerce.number().min(0),
  customNote: z.string().trim().max(500).optional().or(z.literal('')),
  intentPayload: z.record(z.string(), z.unknown()).optional(),
});

export type StudentInput = z.infer<typeof studentSchema>;
export type CourseInput = z.infer<typeof courseSchema>;
export type BatchInput = z.infer<typeof batchSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
