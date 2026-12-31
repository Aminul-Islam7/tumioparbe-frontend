import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { batches, coupons, courses, enrollments, membershipPlans } from '@/db/schema';

export interface PricingLineItem {
  itemType:
    | 'admission_fee'
    | 'tuition_allowance'
    | 'annual_platform_fee'
    | 'membership_fee'
    | 'event_fee'
    | 'custom_fee'
    | 'coupon_discount';
  label: string;
  labelBn: string;
  amount: number;
}

export interface PricingBreakdown {
  subtotal: number;
  discount: number;
  total: number;
  allowanceDays: number;
  pendingDeductionDays: number;
  netDaysToGrant: number;
  includesAnnualFee: boolean;
  annualFeeYear: number | null;
  couponId: string | null;
  couponCode: string | null;
  items: PricingLineItem[];
}

export function getCurrentDhakaYear(): number {
  const now = new Date();
  const dhakaYear = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
  }).format(now);
  return Number(dhakaYear) || now.getUTCFullYear();
}

export function getEnrollmentAccessState(enrollment: {
  accessEndsAt: Date;
  emergencyEndsAt: Date | null;
  emergencyUsedForCycle: boolean;
  pendingDeductionDays: number;
}) {
  const now = new Date();
  const paidActive = enrollment.accessEndsAt.getTime() > now.getTime();
  const emergencyActive =
    !paidActive &&
    enrollment.emergencyEndsAt !== null &&
    enrollment.emergencyEndsAt.getTime() > now.getTime();
  const hasAccess = paidActive || emergencyActive;

  const effectiveEndsAt = paidActive
    ? enrollment.accessEndsAt
    : emergencyActive && enrollment.emergencyEndsAt
      ? enrollment.emergencyEndsAt
      : enrollment.accessEndsAt;

  const remainingMs = Math.max(0, effectiveEndsAt.getTime() - now.getTime());
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));

  const canUseEmergency = !paidActive && !emergencyActive && !enrollment.emergencyUsedForCycle;

  return {
    hasAccess,
    paidActive,
    emergencyActive,
    effectiveEndsAt,
    remainingDays,
    remainingHours,
    canUseEmergency,
    pendingDeductionDays: enrollment.pendingDeductionDays,
  };
}

async function resolveCoupon(
  couponCode: string | undefined,
  scope: { courseId?: string; membershipPlanId?: string }
) {
  if (!couponCode || !couponCode.trim()) return null;
  const code = couponCode.trim().toUpperCase();

  const matches = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code));

  const valid = matches.filter(
    (c) => c.isActive && (!c.expiresAt || c.expiresAt.getTime() >= Date.now())
  );

  // Prefer exact scope match over global 'all' coupon with the same code
  if (scope.courseId) {
    const exactCourse = valid.find(
      (c) => c.scopeType === 'course' && c.courseId === scope.courseId
    );
    if (exactCourse) return exactCourse;
  }
  if (scope.membershipPlanId) {
    const exactPlan = valid.find(
      (c) => c.scopeType === 'membership' && c.membershipPlanId === scope.membershipPlanId
    );
    if (exactPlan) return exactPlan;
  }

  return valid.find((c) => c.scopeType === 'all') ?? null;
}

export async function calculateEnrollmentPricing(params: {
  courseId: string;
  batchId: string;
  couponCode?: string;
}): Promise<PricingBreakdown> {
  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, params.courseId))
    .limit(1);
  if (!course) throw new Error('Course not found.');

  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, params.batchId))
    .limit(1);
  if (!batch || batch.courseId !== course.id) throw new Error('Batch not found for this course.');

  const admissionFee = Number(course.admissionFee) || 0;
  const tuitionFee =
    batch.tuitionFeeOverride !== null
      ? Number(batch.tuitionFeeOverride)
      : Number(course.tuitionFee);
  const allowanceDays = batch.allowanceDaysOverride ?? course.allowanceDays;

  const annualEnabled =
    batch.annualFeeEnabledOverride !== null
      ? batch.annualFeeEnabledOverride
      : course.annualFeeEnabled;
  const annualFeeAmount = annualEnabled
    ? Number(batch.annualFeeAmountOverride ?? course.annualFeeAmount) || 0
    : 0;

  const currentYear = getCurrentDhakaYear();
  const items: PricingLineItem[] = [];

  if (admissionFee > 0) {
    items.push({
      itemType: 'admission_fee',
      label: `Admission Fee (${course.name})`,
      labelBn: `ভর্তি ফি (${course.nameBn || course.name})`,
      amount: admissionFee,
    });
  }

  items.push({
    itemType: 'tuition_allowance',
    label: `Tuition Fee (${allowanceDays} days access)`,
    labelBn: `টিউশন ফি (${allowanceDays} দিনের অ্যাক্সেস)`,
    amount: tuitionFee,
  });

  if (annualFeeAmount > 0) {
    items.push({
      itemType: 'annual_platform_fee',
      label: `Annual Platform & Session Fee (${currentYear})`,
      labelBn: `বার্ষিক সেশন ও প্ল্যাটফর্ম ফি (${currentYear})`,
      amount: annualFeeAmount,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const coupon = await resolveCoupon(params.couponCode, { courseId: course.id });

  let discount = 0;
  if (coupon) {
    const admDisc = Math.min(admissionFee, Number(coupon.admissionFeeDiscount) || 0);
    const tuiDisc = Math.min(
      tuitionFee,
      (Number(coupon.tuitionFeeDiscount) || 0) + (Number(coupon.firstCycleDiscount) || 0)
    );
    const annDisc = Math.min(annualFeeAmount, Number(coupon.annualFeeDiscount) || 0);
    discount = Math.min(subtotal, admDisc + tuiDisc + annDisc);

    if (discount > 0) {
      items.push({
        itemType: 'coupon_discount',
        label: `Coupon Discount (${coupon.code})`,
        labelBn: `কুপন ডিসকাউন্ট (${coupon.code})`,
        amount: -discount,
      });
    }
  }

  return {
    subtotal,
    discount,
    total: Math.max(0, subtotal - discount),
    allowanceDays,
    pendingDeductionDays: 0,
    netDaysToGrant: allowanceDays,
    includesAnnualFee: annualFeeAmount > 0,
    annualFeeYear: annualFeeAmount > 0 ? currentYear : null,
    couponId: coupon?.id ?? null,
    couponCode: coupon?.code ?? null,
    items,
  };
}

export async function calculateRenewalPricing(params: {
  enrollmentId: string;
  couponCode?: string;
}): Promise<PricingBreakdown> {
  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, params.enrollmentId))
    .limit(1);
  if (!enrollment) throw new Error('Enrollment not found.');

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, enrollment.courseId))
    .limit(1);
  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, enrollment.batchId))
    .limit(1);

  if (!course || !batch) throw new Error('Course or batch not found.');

  // Priority: enrollment.tuitionFeeOverride > batch.tuitionFeeOverride > course.tuitionFee
  const tuitionFee =
    enrollment.tuitionFeeOverride !== null
      ? Number(enrollment.tuitionFeeOverride)
      : batch.tuitionFeeOverride !== null
        ? Number(batch.tuitionFeeOverride)
        : Number(course.tuitionFee);

  const allowanceDays = batch.allowanceDaysOverride ?? course.allowanceDays;
  const currentYear = getCurrentDhakaYear();

  const annualEnabled =
    batch.annualFeeEnabledOverride !== null
      ? batch.annualFeeEnabledOverride
      : course.annualFeeEnabled;

  const alreadyPaidOrWaivedThisYear =
    enrollment.annualFeePaidYear === currentYear ||
    enrollment.annualFeeWaivedYear === currentYear;

  const annualFeeAmount =
    annualEnabled && !alreadyPaidOrWaivedThisYear
      ? Number(batch.annualFeeAmountOverride ?? course.annualFeeAmount) || 0
      : 0;

  const pendingDeductionDays = Math.max(0, enrollment.pendingDeductionDays || 0);
  const netDaysToGrant = Math.max(1, allowanceDays - pendingDeductionDays);

  const items: PricingLineItem[] = [
    {
      itemType: 'tuition_allowance',
      label:
        pendingDeductionDays > 0
          ? `Tuition Renewal (${allowanceDays}d − ${pendingDeductionDays}d adjusted = ${netDaysToGrant}d)`
          : `Tuition Renewal (${allowanceDays} days access)`,
      labelBn:
        pendingDeductionDays > 0
          ? `টিউশন ফি নবায়ন (${allowanceDays} দিন − ${pendingDeductionDays} দিন সমন্বয় = ${netDaysToGrant} দিন)`
          : `টিউশন ফি নবায়ন (${allowanceDays} দিনের অ্যাক্সেস)`,
      amount: tuitionFee,
    },
  ];

  if (annualFeeAmount > 0) {
    items.push({
      itemType: 'annual_platform_fee',
      label: `Annual Platform & Session Fee (${currentYear})`,
      labelBn: `বার্ষিক সেশন ও প্ল্যাটফর্ম ফি (${currentYear})`,
      amount: annualFeeAmount,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const coupon = await resolveCoupon(params.couponCode, { courseId: course.id });

  let discount = 0;
  if (coupon) {
    const tuiDisc = Math.min(tuitionFee, Number(coupon.tuitionFeeDiscount) || 0);
    const annDisc = Math.min(annualFeeAmount, Number(coupon.annualFeeDiscount) || 0);
    discount = Math.min(subtotal, tuiDisc + annDisc);

    if (discount > 0) {
      items.push({
        itemType: 'coupon_discount',
        label: `Coupon Discount (${coupon.code})`,
        labelBn: `কুপন ডিসকাউন্ট (${coupon.code})`,
        amount: -discount,
      });
    }
  }

  return {
    subtotal,
    discount,
    total: Math.max(0, subtotal - discount),
    allowanceDays,
    pendingDeductionDays,
    netDaysToGrant,
    includesAnnualFee: annualFeeAmount > 0,
    annualFeeYear: annualFeeAmount > 0 ? currentYear : null,
    couponId: coupon?.id ?? null,
    couponCode: coupon?.code ?? null,
    items,
  };
}

export async function calculateMembershipPricing(params: {
  planId: string;
  annualAlreadyPaidThisYear?: boolean;
  couponCode?: string;
}): Promise<PricingBreakdown> {
  const [plan] = await db
    .select()
    .from(membershipPlans)
    .where(eq(membershipPlans.id, params.planId))
    .limit(1);
  if (!plan) throw new Error('Membership plan not found.');

  const fee = Number(plan.fee) || 0;
  const currentYear = getCurrentDhakaYear();
  const annualFeeAmount =
    plan.annualFeeEnabled && !params.annualAlreadyPaidThisYear
      ? Number(plan.annualFeeAmount) || 0
      : 0;

  const items: PricingLineItem[] = [
    {
      itemType: 'membership_fee',
      label: `${plan.name} (${plan.allowanceDays} days)`,
      labelBn: `${plan.nameBn || plan.name} (${plan.allowanceDays} দিন)`,
      amount: fee,
    },
  ];

  if (annualFeeAmount > 0) {
    items.push({
      itemType: 'annual_platform_fee',
      label: `Annual Platform & Session Fee (${currentYear})`,
      labelBn: `বার্ষিক সেশন ও প্ল্যাটফর্ম ফি (${currentYear})`,
      amount: annualFeeAmount,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const coupon = await resolveCoupon(params.couponCode, { membershipPlanId: plan.id });

  let discount = 0;
  if (coupon) {
    const feeDisc = Math.min(fee, Number(coupon.tuitionFeeDiscount) || 0);
    const annDisc = Math.min(annualFeeAmount, Number(coupon.annualFeeDiscount) || 0);
    discount = Math.min(subtotal, feeDisc + annDisc);
    if (discount > 0) {
      items.push({
        itemType: 'coupon_discount',
        label: `Coupon Discount (${coupon.code})`,
        labelBn: `কুপন ডিসকাউন্ট (${coupon.code})`,
        amount: -discount,
      });
    }
  }

  return {
    subtotal,
    discount,
    total: Math.max(0, subtotal - discount),
    allowanceDays: plan.allowanceDays,
    pendingDeductionDays: 0,
    netDaysToGrant: plan.allowanceDays,
    includesAnnualFee: annualFeeAmount > 0,
    annualFeeYear: annualFeeAmount > 0 ? currentYear : null,
    couponId: coupon?.id ?? null,
    couponCode: coupon?.code ?? null,
    items,
  };
}
