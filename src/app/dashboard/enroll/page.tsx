'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  CreditCard,
  Info,
  Loader2,
  Tag,
  Ticket,
  User,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { BkashIcon } from '@/components/shared/bkash-icon';
import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Input, Label } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface PublicCoupon {
  id: string;
  code: string;
  offerMessage: string | null;
  offerMessageBn: string | null;
}

interface CourseItem {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  allowanceDays: number;
  tuitionFee: string;
  batches: Array<{ id: string; name: string; timingDisplay: string }>;
  featuredCoupon?: PublicCoupon | null;
  publicCoupons?: PublicCoupon[];
}

interface StudentItem {
  id: string;
  name: string;
  isSelf: boolean;
}

interface Breakdown {
  subtotal: number;
  discount: number;
  total: number;
  allowanceDays: number;
  pendingDeductionDays: number;
  netDaysToGrant: number;
  couponCode: string | null;
  items: Array<{ itemType: string; label: string; labelBn: string; amount: number }>;
}

function EnrollCheckoutInner() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseSlug = searchParams.get('course');
  const studentParam = searchParams.get('student');
  const renewEnrollmentId = searchParams.get('renew');

  const isRenewal = Boolean(renewEnrollmentId);

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<FeedbackState | null>(null);
  const [payFeedback, setPayFeedback] = useState<FeedbackState | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        if (!isRenewal) {
          const [cRes, sRes] = await Promise.all([
            fetch('/api/courses'),
            fetch('/api/students'),
          ]);
          const cData = await cRes.json();
          const sData = await sRes.json();
          const loadedCourses: CourseItem[] = cData.courses ?? [];
          const loadedStudents: StudentItem[] = sData.students ?? [];
          setCourses(loadedCourses);
          setStudents(loadedStudents);

          const matchedCourse =
            loadedCourses.find((c) => c.slug === courseSlug || c.id === courseSlug) ||
            loadedCourses[0];
          if (matchedCourse) {
            setSelectedCourseId(matchedCourse.id);
            if (matchedCourse.batches[0]) {
              setSelectedBatchId(matchedCourse.batches[0].id);
            }
          }

          const matchedStudent =
            loadedStudents.find((s) => s.id === studentParam) || loadedStudents[0];
          if (matchedStudent) {
            setSelectedStudentId(matchedStudent.id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [courseSlug, studentParam, isRenewal]);

  const fetchPreview = useCallback(
    async (code: string, showCouponResult = false) => {
      const normalized = code.trim().toUpperCase();
      if (isRenewal && renewEnrollmentId) {
        setCalculating(true);
        try {
          const res = await fetch('/api/coupons/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'renewal',
              enrollmentId: renewEnrollmentId,
              couponCode: normalized,
            }),
          });
          const data = await res.json();
          if (res.ok) {
            setBreakdown(data.breakdown);
            const applied = data.breakdown?.couponCode ?? null;
            setAppliedCoupon(applied);
            if (showCouponResult && normalized) {
              setCouponFeedback(
                applied
                  ? {
                      type: 'success',
                      message:
                        locale === 'bn'
                          ? `কুপন "${applied}" সফলভাবে প্রয়োগ হয়েছে!`
                          : 'Coupon applied successfully!',
                    }
                  : {
                      type: 'error',
                      message:
                        locale === 'bn'
                          ? 'এই কুপন কোডটি সঠিক নয় বা মেয়াদোত্তীর্ণ।'
                          : 'Invalid or expired coupon code for this plan.',
                    }
              );
            }
          }
        } finally {
          setCalculating(false);
        }
      } else if (selectedCourseId && selectedBatchId) {
        setCalculating(true);
        try {
          const res = await fetch('/api/coupons/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'enrollment',
              courseId: selectedCourseId,
              batchId: selectedBatchId,
              couponCode: normalized,
            }),
          });
          const data = await res.json();
          if (res.ok) {
            setBreakdown(data.breakdown);
            const applied = data.breakdown?.couponCode ?? null;
            setAppliedCoupon(applied);
            if (showCouponResult && normalized) {
              setCouponFeedback(
                applied
                  ? {
                      type: 'success',
                      message:
                        locale === 'bn'
                          ? `কুপন "${applied}" সফলভাবে প্রয়োগ হয়েছে!`
                          : 'Coupon applied successfully!',
                    }
                  : {
                      type: 'error',
                      message:
                        locale === 'bn'
                          ? 'এই কুপন কোডটি এই কোর্সের জন্য প্রযোজ্য নয় বা মেয়াদোত্তীর্ণ।'
                          : 'Invalid or expired coupon code for this course.',
                    }
              );
            }
          }
        } finally {
          setCalculating(false);
        }
      }
    },
    [isRenewal, renewEnrollmentId, selectedCourseId, selectedBatchId, locale]
  );

  useEffect(() => {
    void fetchPreview('');
    setCouponFeedback(null);
  }, [selectedCourseId, selectedBatchId, renewEnrollmentId, isRenewal, fetchPreview]);

  const handleToggleOffer = async (code: string) => {
    if (appliedCoupon === code) {
      setCouponCode('');
      setCouponFeedback(null);
      await fetchPreview('', false);
    } else {
      setCouponCode(code);
      await fetchPreview(code, true);
    }
  };

  const handleApplyCoupon = async () => {
    setCouponFeedback(null);
    if (!couponCode.trim()) {
      await fetchPreview('', false);
      return;
    }
    await fetchPreview(couponCode, true);
  };

  const handlePay = async () => {
    setPayFeedback(null);
    setSubmitting(true);
    try {
      const payload = isRenewal
        ? {
            purpose: 'course_renewal',
            enrollmentId: renewEnrollmentId,
            couponCode: appliedCoupon || couponCode.trim() || undefined,
          }
        : {
            purpose: 'course_enrollment',
            studentId: selectedStudentId,
            courseId: selectedCourseId,
            batchId: selectedBatchId,
            couponCode: appliedCoupon || couponCode.trim() || undefined,
          };

      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayFeedback({ type: 'error', message: data.error || t.common.errorGeneric });
        return;
      }

      if (data.freeCheckout && data.redirectUrl) {
        router.push(data.redirectUrl);
        return;
      }

      if (data.bkashURL) {
        window.location.href = data.bkashURL;
      }
    } catch {
      setPayFeedback({ type: 'error', message: t.common.networkError });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);
  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const availableOffers: PublicCoupon[] = selectedCourse?.featuredCoupon
    ? [selectedCourse.featuredCoupon]
    : selectedCourse?.publicCoupons ?? [];

  if (loading) {
    return (
      <div className="space-y-5">
        <CardSkeleton />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CardSkeleton />
          </div>
          <div className="lg:col-span-4">
            <CardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Soft Pink Banner (legacy design) */}
      <div className="flex items-center gap-3.5 rounded-3xl bg-[var(--tp-profile-soft)] p-4 sm:px-5 sm:py-4 ring-1 ring-[var(--tp-cta)]/20">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--tp-surface)] text-[var(--tp-cta)] shadow-xs">
          <User className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[var(--tp-ink-muted)]">
            {isRenewal
              ? locale === 'bn'
                ? 'ক্লাসরুম রিনিউয়াল'
                : 'Renewing enrollment'
              : selectedCourse
                ? locale === 'bn'
                  ? `ভর্তি: ${selectedCourse.nameBn || selectedCourse.name}`
                  : `Enrolling in ${selectedCourse.name}`
                : locale === 'bn'
                  ? 'কোর্স ভর্তি'
                  : 'Course Enrollment'}
          </p>
          <p className="truncate text-base font-extrabold text-[var(--tp-ink)]">
            {selectedStudent
              ? `${selectedStudent.name}${selectedStudent.isSelf ? ' (Self)' : ''}`
              : isRenewal
                ? locale === 'bn'
                  ? 'অ্যাক্সেস রিনিউ করুন'
                  : 'Renew Access'
                : locale === 'bn'
                  ? 'শিক্ষার্থী নির্বাচন করুন'
                  : 'Select a Student'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Checkout Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Form Card */}
        <div className="tp-surface-card space-y-5 rounded-3xl p-5 sm:p-6 lg:col-span-8">
          {!isRenewal && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t.auth.studentNameLabel} *</Label>
                  {students.length === 0 ? (
                    <Link href="/dashboard/students" className="block">
                      <Button variant="outline" className="h-11 w-full rounded-2xl">
                        <UserPlus className="mr-2 h-4 w-4" />
                        {t.dashboard.addStudent}
                      </Button>
                    </Link>
                  ) : (
                    <CustomSelect
                      value={selectedStudentId}
                      onChange={setSelectedStudentId}
                      options={students.map((s) => ({
                        value: s.id,
                        label: `${s.name}${s.isSelf ? ' (Self)' : ''}`,
                      }))}
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>{t.nav.courses} *</Label>
                  <CustomSelect
                    value={selectedCourseId}
                    onChange={(nextId) => {
                      setSelectedCourseId(nextId);
                      const nextCourse = courses.find((c) => c.id === nextId);
                      setSelectedBatchId(nextCourse?.batches[0]?.id || '');
                      setCouponCode('');
                      setAppliedCoupon(null);
                      setCouponFeedback(null);
                    }}
                    options={courses.map((c) => ({
                      value: c.id,
                      label: locale === 'bn' && c.nameBn ? c.nameBn : c.name,
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{locale === 'bn' ? 'ব্যাচ *' : 'Batch *'}</Label>
                <CustomSelect
                  value={selectedBatchId}
                  onChange={setSelectedBatchId}
                  placeholder={locale === 'bn' ? 'ব্যাচ সিলেক্ট করুন' : 'Select a batch'}
                  options={(selectedCourse?.batches ?? []).map((b) => ({
                    value: b.id,
                    label: b.name,
                    description: b.timingDisplay || undefined,
                  }))}
                />
              </div>
            </>
          )}

          {/* Available Offers (radio-style ticket cards from legacy design) */}
          {availableOffers.length > 0 && (
            <div className="space-y-2">
              <Label>{locale === 'bn' ? 'উপলব্ধ অফার' : 'Available Offers'}</Label>
              <div className="space-y-2">
                {availableOffers.map((offer) => {
                  const active = appliedCoupon === offer.code;
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => void handleToggleOffer(offer.code)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition-all ring-1',
                        active
                          ? 'bg-emerald-500/8 ring-emerald-500/60 dark:bg-emerald-500/12'
                          : 'bg-[var(--tp-surface-subtle)]/70 ring-black/6 hover:ring-emerald-500/40 dark:ring-white/10'
                      )}
                    >
                      {active ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-[var(--tp-ink-muted)]/60" />
                      )}
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                          active
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[var(--tp-surface)] text-[var(--tp-ink-muted)]'
                        )}
                      >
                        <Ticket className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-sm font-extrabold text-[var(--tp-ink)]">
                          {offer.code}
                        </p>
                        {(offer.offerMessage || offer.offerMessageBn) && (
                          <p className="truncate text-xs text-[var(--tp-ink-muted)]">
                            {locale === 'bn' && offer.offerMessageBn
                              ? offer.offerMessageBn
                              : offer.offerMessage}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Coupon Input */}
          <div className="space-y-1.5">
            <Label>
              {locale === 'bn' ? 'কুপন কোড (ঐচ্ছিক)' : 'Coupon Code (Optional)'}
            </Label>
            <div className="flex gap-2">
              <Input
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  if (couponFeedback) setCouponFeedback(null);
                }}
                placeholder={locale === 'bn' ? 'কুপন কোড লিখুন' : 'ENTER COUPON CODE'}
                className="font-mono uppercase"
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0 rounded-full px-5 font-semibold"
                onClick={() => void handleApplyCoupon()}
                disabled={calculating}
              >
                {calculating ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Tag className="mr-1.5 h-3.5 w-3.5" />
                )}
                {t.dashboard.applyCoupon}
              </Button>
            </div>
            {couponFeedback && (
              <p
                className={cn(
                  'flex items-center gap-1.5 pt-0.5 text-xs font-semibold',
                  couponFeedback.type === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {couponFeedback.type === 'success' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {couponFeedback.message}
              </p>
            )}
          </div>
        </div>

        {/* Right Sticky Fee Summary Card */}
        <div className="tp-surface-card space-y-4 rounded-3xl p-5 sm:p-6 lg:sticky lg:top-6 lg:col-span-4">
          <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">
            {locale === 'bn' ? 'ফি বিবরণী' : 'Fee Summary'}
          </h3>

          {calculating && !breakdown ? (
            <div className="flex items-center justify-center py-6 text-xs text-[var(--tp-ink-muted)]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Calculating...
            </div>
          ) : breakdown ? (
            <div className="space-y-2.5 text-sm">
              {breakdown.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      item.amount < 0
                        ? 'font-medium text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--tp-ink-muted)]'
                    )}
                  >
                    {locale === 'bn' && item.labelBn ? item.labelBn : item.label}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-mono tabular-nums',
                      item.amount < 0
                        ? 'font-bold text-emerald-600 dark:text-emerald-400'
                        : 'font-semibold text-[var(--tp-ink)]'
                    )}
                  >
                    {item.amount < 0
                      ? `-৳${Math.abs(item.amount).toLocaleString()}`
                      : `৳${item.amount.toLocaleString()}`}
                  </span>
                </div>
              ))}

              <div className="flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
                <span className="font-bold text-[var(--tp-ink)]">
                  {locale === 'bn' ? 'আজ মোট প্রদেয়' : 'Total Payable Today'}
                </span>
                <span className="font-mono text-xl font-extrabold tabular-nums text-[var(--tp-cta)]">
                  ৳{breakdown.total.toLocaleString()}
                </span>
              </div>

              {breakdown.allowanceDays > 0 && (
                <p className="text-xs text-[var(--tp-ink-muted)]">
                  {locale === 'bn'
                    ? `অ্যাক্সেস মেয়াদ: ${breakdown.netDaysToGrant || breakdown.allowanceDays} দিন`
                    : `Access allowance: ${breakdown.netDaysToGrant || breakdown.allowanceDays} days`}
                </p>
              )}
            </div>
          ) : (
            <p className="py-4 text-xs text-[var(--tp-ink-muted)]">
              {locale === 'bn'
                ? 'ফি দেখতে কোর্স ও ব্যাচ নির্বাচন করুন।'
                : 'Select a course and batch to preview fees.'}
            </p>
          )}

          {/* Friendly Info Notice */}
          <div className="flex items-start gap-2 rounded-2xl bg-[var(--tp-coupon-soft)] px-3.5 py-2.5 text-[11px] font-medium text-[var(--tp-coupon-accent)] dark:bg-amber-950/35 dark:text-amber-200">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {locale === 'bn'
                ? 'রিনিউয়াল সম্পন্ন হলে ক্লাসরুম অ্যাক্সেস তাৎক্ষণিকভাবে চালু হবে।'
                : 'Classroom access activates immediately once payment is verified.'}
            </span>
          </div>

          <InlineFeedback status={payFeedback} />

          <div className="space-y-2.5 pt-1">
            <Button
              className="h-12 w-full rounded-full bg-[#E2136E] font-bold text-white shadow-md shadow-[#E2136E]/25 hover:bg-[#C61060]"
              size="lg"
              onClick={() => void handlePay()}
              disabled={
                submitting ||
                calculating ||
                !breakdown ||
                (!isRenewal && (!selectedStudentId || !selectedBatchId))
              }
            >
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : breakdown?.total === 0 ? (
                <CreditCard className="mr-2 h-4 w-4" />
              ) : (
                <BkashIcon className="mr-2 h-6 w-6" />
              )}
              {breakdown?.total === 0 ? t.common.confirm : t.dashboard.payWithBkash}
            </Button>

            <Link href={isRenewal ? '/dashboard' : '/dashboard/courses'} className="block">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full rounded-full border-[var(--tp-cta)]/40 font-bold text-[var(--tp-cta)] hover:bg-[var(--tp-cta-soft)]"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                {t.common.cancel}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EnrollPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">...</div>}>
      <EnrollCheckoutInner />
    </Suspense>
  );
}
