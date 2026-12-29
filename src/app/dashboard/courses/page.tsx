'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Calendar, Sparkles, Tag, ArrowRight } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';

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
  batches: Array<{
    id: string;
    name: string;
    timingDisplay: string;
  }>;
  publicCoupons: Array<{
    id: string;
    code: string;
    offerMessage: string | null;
    offerMessageBn: string | null;
  }>;
}

export default function CoursesPage() {
  const { t, locale } = useI18n();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="course" className="mb-2">
            <BookOpen className="mr-1 h-3 w-3" /> {t.nav.courses}
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {locale === 'bn' ? 'আমাদের কোর্সসমূহ' : 'Explore Courses'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {locale === 'bn'
              ? 'সন্তানের বা নিজের জন্য উপযুক্ত ব্যাচ বেছে নিয়ে সহজেই ভর্তি হোন'
              : 'Pick a course and batch to start live classes and classroom resources'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : courses.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          {locale === 'bn' ? 'এই মুহূর্তে কোনো সক্রিয় কোর্স নেই।' : 'No active courses available right now.'}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const title = locale === 'bn' && course.nameBn ? course.nameBn : course.name;
            const desc =
              locale === 'bn' && course.descriptionBn ? course.descriptionBn : course.description;
            const coupon = course.publicCoupons[0];

            return (
              <Card
                key={course.id}
                className="flex flex-col overflow-hidden border-[color:var(--domain-course-border)] transition-shadow hover:shadow-md"
              >
                <div className="h-2 w-full bg-[color:var(--domain-course)]" />
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-xl">{title}</CardTitle>
                    <Badge variant="course">{course.allowanceDays}d</Badge>
                  </div>
                  {desc && <CardDescription className="line-clamp-3">{desc}</CardDescription>}
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[color:var(--domain-course-soft)] p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">{t.dashboard.tuitionFeeLabel}</p>
                      <p className="font-bold">৳{Number(course.tuitionFee).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t.dashboard.admissionFeeLabel}</p>
                      <p className="font-bold">৳{Number(course.admissionFee).toLocaleString()}</p>
                    </div>
                  </div>

                  {course.annualFeeEnabled && Number(course.annualFeeAmount) > 0 && (
                    <p className="text-xs text-muted-foreground">
                      + {t.dashboard.annualFeeLabel}: ৳{Number(course.annualFeeAmount).toLocaleString()}/yr
                    </p>
                  )}

                  {coupon && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                      <Tag className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {locale === 'bn' && coupon.offerMessageBn
                          ? coupon.offerMessageBn
                          : coupon.offerMessage || `Use code ${coupon.code}`}
                      </span>
                    </div>
                  )}

                  {course.batches.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {locale === 'bn' ? 'উপলব্ধ ব্যাচসমূহ' : 'Available Batches'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {course.batches.map((b) => (
                          <Badge key={b.id} variant="outline" className="text-[11px]">
                            {b.name} {b.timingDisplay ? `• ${b.timingDisplay}` : ''}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>

                <CardFooter>
                  <Link
                    href={`/dashboard/enroll?course=${encodeURIComponent(course.slug)}`}
                    className="w-full"
                  >
                    <Button className="w-full">
                      <Sparkles className="mr-1.5 h-4 w-4" />
                      {locale === 'bn' ? 'ভর্তি হোন' : 'Enroll Now'}
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
