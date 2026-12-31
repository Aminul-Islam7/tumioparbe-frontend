'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Tag,
  User,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface StudentOption {
  id: string;
  name: string;
  isSelf: boolean;
}

interface EnrollmentSummary {
  id: string;
  studentId: string;
  courseId: string;
  isActive: boolean;
  batch: { name: string; timingDisplay: string };
  enrolledAt: string;
}

interface CourseItem {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  descriptionBn: string | null;
  admissionFee: string;
  tuitionFee: string;
  allowanceDays: number;
  annualFeeEnabled: boolean;
  annualFeeAmount: string;
  audienceType: string;
  batches: Array<{ id: string; name: string; timingDisplay: string }>;
  publicCoupons: Array<{
    id: string;
    code: string;
    offerMessage: string | null;
    offerMessageBn: string | null;
    admissionFeeDiscount: string;
    tuitionFeeDiscount: string;
  }>;
}

export default function CoursesPage() {
  const { t, locale } = useI18n();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/courses').then((r) => r.json()),
      fetch('/api/students').then((r) => (r.ok ? r.json() : { students: [] })),
      fetch('/api/enrollments').then((r) => (r.ok ? r.json() : { enrollments: [] })),
    ])
      .then(([cData, sData, eData]) => {
        setCourses(cData.courses ?? []);
        const sList: StudentOption[] = sData.students ?? [];
        setStudents(sList);
        if (sList[0]) setSelectedStudentId(sList[0].id);
        setEnrollments(eData.enrollments ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  return (
    <div className="space-y-6">
      {/* Child Selector Pills (restored from original Tumio Parbe Courses screen) */}
      {students.length > 1 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-[var(--tp-ink-muted)]">
            {locale === 'bn' ? 'শিক্ষার্থী বেছে নিন:' : 'Select a child:'}
          </span>
          {students.map((st) => {
            const active = st.id === selectedStudentId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStudentId(st.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all',
                  active
                    ? 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)] ring-2 ring-[var(--tp-course-accent)]'
                    : 'bg-[var(--tp-surface)] text-[var(--tp-ink-muted)] shadow-sm hover:text-[var(--tp-ink)]'
                )}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-current/10">
                  <User className="h-3.5 w-3.5" />
                </span>
                {st.name}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : courses.length === 0 ? (
        <div className="tp-surface-card rounded-3xl p-10 text-center text-[var(--tp-ink-muted)]">
          {locale === 'bn'
            ? 'এই মুহূর্তে কোনো সক্রিয় কোর্স নেই।'
            : 'No active courses available right now.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => {
            const title = locale === 'bn' && course.nameBn ? course.nameBn : course.name;
            const desc =
              locale === 'bn' && course.descriptionBn ? course.descriptionBn : course.description;
            const coupon = course.publicCoupons[0];
            const existingEnr = enrollments.find(
              (e) =>
                e.isActive &&
                e.courseId === course.id &&
                (!selectedStudentId || e.studentId === selectedStudentId)
            );

            const admRaw = Number(course.admissionFee);
            const tuiRaw = Number(course.tuitionFee);
            const admDisc = coupon ? Math.min(admRaw, Number(coupon.admissionFeeDiscount || 0)) : 0;
            const tuiDisc = coupon ? Math.min(tuiRaw, Number(coupon.tuitionFeeDiscount || 0)) : 0;
            const admFinal = admRaw - admDisc;
            const tuiFinal = tuiRaw - tuiDisc;

            return (
              <div
                key={course.id}
                className={cn(
                  'tp-surface-card flex flex-col overflow-hidden rounded-3xl transition-transform hover:-translate-y-0.5',
                  existingEnr && 'ring-2 ring-[var(--tp-live-accent)]'
                )}
              >
                {/* Status / Offer Banner */}
                {existingEnr ? (
                  <div className="flex items-center gap-2 bg-[var(--tp-live-accent)] px-5 py-2.5 text-xs font-bold text-white">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {selectedStudent ? `${selectedStudent.name} ` : ''}
                      {locale === 'bn' ? 'ভর্তি আছেন' : 'is enrolled'}
                    </span>
                  </div>
                ) : coupon ? (
                  <div className="flex items-center gap-2 bg-linear-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-xs font-bold text-white">
                    <Tag className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {locale === 'bn' && coupon.offerMessageBn
                        ? coupon.offerMessageBn
                        : coupon.offerMessage || `Offer code: ${coupon.code}`}
                    </span>
                  </div>
                ) : (
                  <div className="h-1.5 w-full bg-[var(--tp-course-accent)]" />
                )}

                <div className="flex flex-1 flex-col gap-4 p-6">
                  <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">{title}</h3>

                  {desc && (
                    <p className="line-clamp-3 text-sm text-[var(--tp-ink-muted)]">{desc}</p>
                  )}

                  {/* Fee Box */}
                  <div className="space-y-2 rounded-2xl bg-[var(--tp-course-soft)] p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--tp-ink-muted)]">
                        {t.dashboard.admissionFeeLabel}
                        {admDisc > 0 && admRaw > 0 && (
                          <span className="ml-1.5 font-bold text-emerald-600">
                            ({Math.round((admDisc / admRaw) * 100)}% off)
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums font-extrabold text-[var(--tp-ink)]">
                        {admDisc > 0 && (
                          <span className="mr-1.5 text-xs font-normal text-[var(--tp-ink-muted)] line-through">
                            ৳{admRaw.toLocaleString()}
                          </span>
                        )}
                        ৳{admFinal.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--tp-ink-muted)]">
                        {t.dashboard.tuitionFeeLabel}{' '}
                        <span className="font-normal opacity-80">
                          {locale === 'bn'
                            ? `(প্রতি ${course.allowanceDays} দিন)`
                            : `(every ${course.allowanceDays} days)`}
                        </span>
                        {tuiDisc > 0 && tuiRaw > 0 && (
                          <span className="ml-1.5 font-bold text-emerald-600">
                            ({Math.round((tuiDisc / tuiRaw) * 100)}% off)
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums font-extrabold text-[var(--tp-ink)]">
                        {tuiDisc > 0 && (
                          <span className="mr-1.5 text-xs font-normal text-[var(--tp-ink-muted)] line-through">
                            ৳{tuiRaw.toLocaleString()}
                          </span>
                        )}
                        ৳{tuiFinal.toLocaleString()}
                      </span>
                    </div>

                    {course.annualFeeEnabled && Number(course.annualFeeAmount) > 0 && (
                      <div className="border-t border-sky-500/15 pt-1.5 text-[11px] text-[var(--tp-ink-muted)]">
                        + {t.dashboard.annualFeeLabel}: ৳{Number(course.annualFeeAmount).toLocaleString()}/yr
                      </div>
                    )}
                  </div>

                  {/* Batches */}
                  {existingEnr ? (
                    <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3.5 text-xs space-y-1">
                      <p className="font-bold text-[var(--tp-ink)]">{existingEnr.batch.name}</p>
                      <p className="text-[var(--tp-ink-muted)]">
                        {existingEnr.batch.timingDisplay || 'Regular schedule'}
                      </p>
                    </div>
                  ) : course.batches.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--tp-ink-muted)]">
                        <Calendar className="h-3.5 w-3.5" />
                        {locale === 'bn' ? 'ব্যাচসমূহ' : 'Available Batches'} ({course.batches.length})
                      </p>
                      <div className="overflow-hidden rounded-2xl bg-[var(--tp-surface-subtle)] p-2">
                        <div className="max-h-[128px] space-y-2 overflow-y-auto px-2 py-1.5">
                          {course.batches.map((b) => (
                            <div key={b.id} className="flex items-start gap-2 text-xs leading-snug">
                              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tp-ink-muted)]" />
                              <div className="min-w-0">
                                <span className="font-semibold text-[var(--tp-ink)]">{b.name}</span>
                                {b.timingDisplay && (
                                  <span className="text-[var(--tp-ink-muted)]">
                                    : {b.timingDisplay}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-auto pt-2">
                    {existingEnr ? (
                      <Link href={`/dashboard/classrooms/${existingEnr.id}`} className="block">
                        <Button
                          variant="outline"
                          className="w-full rounded-full border-emerald-500/40 font-bold text-emerald-700 dark:text-emerald-300"
                        >
                          {t.dashboard.enterClassroom}
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      </Link>
                    ) : (
                      <Link
                        href={`/dashboard/enroll?course=${encodeURIComponent(course.slug)}${
                          selectedStudentId ? `&student=${selectedStudentId}` : ''
                        }`}
                        className="block"
                      >
                        <Button className="w-full rounded-full bg-sky-500 font-bold text-white hover:bg-sky-600 shadow-none">
                          <ArrowRight className="mr-1.5 h-4 w-4" />
                          {selectedStudent
                            ? locale === 'bn'
                              ? `${selectedStudent.name}-কে ভর্তি করুন`
                              : `Enroll ${selectedStudent.name}`
                            : locale === 'bn'
                              ? 'ভর্তি হোন'
                              : 'Enroll Now'}
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
