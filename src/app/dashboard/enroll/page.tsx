'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, CreditCard, Loader2, Tag, UserPlus } from 'lucide-react';
import { Input, Label } from '@/components/ui/input';
import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { BkashIcon } from '@/components/shared/bkash-icon';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { CustomSelect } from '@/components/ui/custom-select';
import Link from 'next/link';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';

interface CourseItem {
    id: string;
    slug: string;
    name: string;
    nameBn: string | null;
    batches: Array<{ id: string; name: string; timingDisplay: string }>;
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
    const renewEnrollmentId = searchParams.get('renew');

    const isRenewal = Boolean(renewEnrollmentId);

    const [courses, setCourses] = useState<CourseItem[]>([]);
    const [students, setStudents] = useState<StudentItem[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [selectedBatchId, setSelectedBatchId] = useState('');
    const [selectedStudentId, setSelectedStudentId] = useState('');
    const [couponCode, setCouponCode] = useState('');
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
                    if (loadedStudents[0]) {
                        setSelectedStudentId(loadedStudents[0].id);
                    }
                }
            } finally {
                setLoading(false);
            }
        }
        void load();
    }, [courseSlug, isRenewal]);

    const fetchPreview = useCallback(
        async (code?: string) => {
            if (isRenewal && renewEnrollmentId) {
                setCalculating(true);
                try {
                    const res = await fetch('/api/coupons/validate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            mode: 'renewal',
                            enrollmentId: renewEnrollmentId,
                            couponCode: code ?? couponCode,
                        }),
                    });
                    const data = await res.json();
                    if (res.ok) setBreakdown(data.breakdown);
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
                            couponCode: code ?? couponCode,
                        }),
                    });
                    const data = await res.json();
                    if (res.ok) setBreakdown(data.breakdown);
                } finally {
                    setCalculating(false);
                }
            }
        },
        [isRenewal, renewEnrollmentId, selectedCourseId, selectedBatchId, couponCode]
    );

    useEffect(() => {
        void fetchPreview('');
    }, [selectedCourseId, selectedBatchId, renewEnrollmentId, isRenewal, fetchPreview]);

    const handleApplyCoupon = async () => {
        await fetchPreview(couponCode);
        toast.info(locale === 'bn' ? 'কুপন যাচাই করা হয়েছে' : 'Coupon checked');
    };

    const handlePay = async () => {
        setSubmitting(true);
        try {
            const payload = isRenewal
                ? {
                      purpose: 'course_renewal',
                      enrollmentId: renewEnrollmentId,
                      couponCode: couponCode || undefined,
                  }
                : {
                      purpose: 'course_enrollment',
                      studentId: selectedStudentId,
                      courseId: selectedCourseId,
                      batchId: selectedBatchId,
                      couponCode: couponCode || undefined,
                  };

            const res = await fetch('/api/payments/initiate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
                toast.error(data.error || t.common.errorGeneric);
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
            toast.error(t.common.networkError);
        } finally {
            setSubmitting(false);
        }
    };

    const selectedCourse = courses.find((c) => c.id === selectedCourseId);

    if (loading) {
        return (
            <div className="container mx-auto max-w-3xl px-4 py-8">
                <CardSkeleton />
            </div>
        );
    }

    return (
        <div className="container mx-auto max-w-3xl px-4 py-8">
            <Card className="shadow-lg">
                <CardHeader>
                    <Badge variant="course" className="mb-2 w-fit">
                        {isRenewal
                            ? t.dashboard.renewNow
                            : locale === 'bn'
                              ? 'কোর্স ভর্তি'
                              : 'Course Enrollment'}
                    </Badge>
                    <CardTitle className="text-2xl font-extrabold">
                        {isRenewal ? t.dashboard.renewNow : t.dashboard.makePayment}
                    </CardTitle>
                    <CardDescription>
                        {locale === 'bn'
                            ? 'ফি বিবরণী যাচাই করে bKash এর মাধ্যমে নিরাপদে পেমেন্ট সম্পন্ন করুন'
                            : 'Review your fee breakdown and complete payment securely with bKash'}
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {!isRenewal && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>{t.auth.studentNameLabel}</Label>
                                {students.length === 0 ? (
                                    <Link href="/dashboard/students">
                                        <Button variant="outline" className="w-full">
                                            <UserPlus className="mr-2 h-4 w-4" />{' '}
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
                                <Label>{t.nav.courses}</Label>
                                <CustomSelect
                                    value={selectedCourseId}
                                    onChange={(nextId) => {
                                        setSelectedCourseId(nextId);
                                        const nextCourse = courses.find((c) => c.id === nextId);
                                        setSelectedBatchId(nextCourse?.batches[0]?.id || '');
                                    }}
                                    options={courses.map((c) => ({
                                        value: c.id,
                                        label: locale === 'bn' && c.nameBn ? c.nameBn : c.name,
                                    }))}
                                />
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>
                                    {locale === 'bn' ? 'ব্যাচ নির্বাচন করুন' : 'Select Batch'}
                                </Label>
                                <CustomSelect
                                    value={selectedBatchId}
                                    onChange={setSelectedBatchId}
                                    placeholder={
                                        locale === 'bn' ? 'ব্যাচ সিলেক্ট করুন' : 'Select a batch'
                                    }
                                    options={(selectedCourse?.batches ?? []).map((b) => ({
                                        value: b.id,
                                        label: b.name,
                                        description: b.timingDisplay || undefined,
                                    }))}
                                />
                            </div>
                        </div>
                    )}

                    {/* Coupon Box */}
                    <div className="space-y-1.5">
                        <Label>{t.dashboard.couponPlaceholder}</Label>
                        <div className="flex gap-2">
                            <Input
                                value={couponCode}
                                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                placeholder="e.g. WELCOME200"
                            />
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={handleApplyCoupon}
                                disabled={calculating}
                            >
                                <Tag className="mr-1.5 h-4 w-4" />
                                {t.dashboard.applyCoupon}
                            </Button>
                        </div>
                    </div>

                    {/* Live Breakdown */}
                    {breakdown && (
                        <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5">
                            {breakdown.items.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center justify-between text-sm"
                                >
                                    <span
                                        className={
                                            item.amount < 0
                                                ? 'text-emerald-600 font-medium'
                                                : 'text-foreground'
                                        }
                                    >
                                        {locale === 'bn' && item.labelBn
                                            ? item.labelBn
                                            : item.label}
                                    </span>
                                    <span
                                        className={
                                            item.amount < 0
                                                ? 'font-mono font-semibold text-emerald-600'
                                                : 'font-mono font-medium'
                                        }
                                    >
                                        {item.amount < 0
                                            ? `-৳${Math.abs(item.amount).toFixed(2)}`
                                            : `৳${item.amount.toFixed(2)}`}
                                    </span>
                                </div>
                            ))}

                            <div className="flex items-center justify-between border-t border-border pt-3 text-base font-extrabold">
                                <span>{t.dashboard.totalPayable}</span>
                                <span className="font-mono text-primary">
                                    ৳{breakdown.total.toFixed(2)}
                                </span>
                            </div>

                            {breakdown.couponCode && (
                                <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Coupon{' '}
                                    {breakdown.couponCode} applied!
                                </p>
                            )}
                        </div>
                    )}

                    <Button
                        className="w-full bg-[#E2136E] text-white shadow-md shadow-[#E2136E]/25 hover:bg-[#C61060] py-6"
                        size="lg"
                        onClick={handlePay}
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
                            <BkashIcon className="mr-2 h-8 w-8" />
                        )}
                        {breakdown?.total === 0 ? t.common.confirm : t.dashboard.payWithBkash}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}

export default function EnrollPage() {
    return (
        <Suspense
            fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}
        >
            <EnrollCheckoutInner />
        </Suspense>
    );
}
