'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Headphones,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Video,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';

interface PublicCourse {
  id: string;
  title: string;
  titleBn: string | null;
  description: string | null;
  tuitionFeeBdt: number;
  admissionFeeBdt: number;
  allowanceDays: number;
  annualFeeEnabled: boolean;
  annualFeeBdt: number;
  batches: Array<{ id: string; name: string; status: string }>;
}

export default function HomePage() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/courses')
      .then((res) => (res.ok ? res.json() : { courses: [] }))
      .then((data) => setCourses(data.courses ?? []))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const features = [
    {
      icon: Video,
      title: locale === 'bn' ? 'লাইভ গুগল মিট ক্লাসরুম' : 'Live Google Meet Classrooms',
      desc:
        locale === 'bn'
          ? 'ক্লাস শুরুর ১০ মিনিট আগে স্বয়ংক্রিয়ভাবে জয়েন বাটন চালু হয় এবং ক্লিক করলেই অটো অ্যাটেনডেন্স রেকর্ড হয়।'
          : 'Join buttons light up 10 minutes before class with automatic attendance tracking and instant link expiry.',
    },
    {
      icon: Headphones,
      title: locale === 'bn' ? 'ইন্টারঅ্যাক্টিভ আবৃত্তি অডিও প্লেয়ার' : 'Interactive Audio Practice Player',
      desc:
        locale === 'bn'
          ? 'গতি নিয়ন্ত্রণ (0.5x–2.0x), ৫ সেকেন্ড স্কিপ এবং A-B লুপ সুবিধা—কবিতা আবৃত্তি অনুশীলনের জন্য বিশেষভাবে তৈরি।'
          : 'Variable speed (0.5x–2.0x), ±5s jump controls, and A-B section looping built for recitation practice.',
    },
    {
      icon: Receipt,
      title: locale === 'bn' ? 'সহজ বিকাশ পেমেন্ট ও তাৎক্ষণিক রসিদ' : 'Instant bKash & Printable Receipts',
      desc:
        locale === 'bn'
          ? 'কোনো জটিল বিল নয়—সহজ সাবস্ক্রিপশন অ্যালাউন্স সিস্টেম এবং যেকোনো সময় প্রফেশনাল পিডিএফ রসিদ ডাউনলোড।'
          : 'Clean allowance-based tuition with instant bKash checkout and downloadable formal PDF/PNG receipts.',
    },
    {
      icon: ShieldCheck,
      title: locale === 'bn' ? 'অভিভাবক ও শিক্ষক পোর্টাল' : 'Dedicated Parent & Teacher Portals',
      desc:
        locale === 'bn'
          ? 'একটি অ্যাকাউন্ট থেকেই একাধিক সন্তানের ক্লাসরুম, উপস্থিতি, নোটিশ ও পেমেন্ট পরিচালনা করুন সহজে।'
          : 'Manage multiple children from one parent account while teachers get a clean batch, attendance, and resource hub.',
    },
  ];

  const primaryCtaHref = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'teacher'
        ? '/teacher'
        : '/dashboard'
    : '/register';

  const primaryCtaLabel = user
    ? locale === 'bn'
      ? 'আমার ড্যাশবোর্ডে যান'
      : 'Open My Dashboard'
    : locale === 'bn'
      ? 'ফ্রি অ্যাকাউন্ট খুলুন'
      : 'Create Free Account';

  return (
    <div className="min-h-screen flex flex-col bg-page">

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-default bg-gradient-to-b from-primary-50/70 via-page to-page dark:from-primary-950/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <Badge variant="course" className="px-3 py-1 text-xs">
                <Sparkles className="w-3.5 h-3.5 mr-1.5 inline" />
                {locale === 'bn'
                  ? 'তুমিও পারবে — অনলাইন ক্লাসরুম ও লার্নিং প্ল্যাটফর্ম'
                  : 'Tumio Parbe — Online Classroom & Learning Platform'}
              </Badge>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-heading leading-tight">
                {locale === 'bn' ? (
                  <>
                    শিশুর সৃজনশীল বিকাশ ও{' '}
                    <span className="text-primary">আবৃত্তি শিক্ষার</span> আধুনিক ক্লাসরুম
                  </>
                ) : (
                  <>
                    A Modern Classroom for{' '}
                    <span className="text-primary">Creative Learning</span> &amp; Recitation
                  </>
                )}
              </h1>

              <p className="text-base sm:text-lg text-body-muted max-w-2xl mx-auto leading-relaxed">
                {locale === 'bn'
                  ? 'লাইভ গুগল মিট ক্লাস, অনুশীলনের অডিও রিসোর্স, অটোমেটিক অ্যাটেনডেন্স এবং সহজ বিকাশ পেমেন্ট—সবকিছু এখন এক জায়গাতেই।'
                  : 'Live Google Meet sessions, interactive recitation audio practice, automated attendance, and seamless bKash tuition management—all in one place.'}
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link href={primaryCtaHref}>
                  <Button size="lg" className="w-full sm:w-auto px-7">
                    {primaryCtaLabel}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <a href="#courses">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto px-7">
                    <BookOpen className="w-4 h-4 mr-2" />
                    {locale === 'bn' ? 'কোর্সসমূহ দেখুন' : 'Explore Courses'}
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Highlights */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((item) => (
              <Card key={item.title} className="border-default hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)] flex items-center justify-center mb-2">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-body-muted leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Live Courses */}
        <section id="courses" className="bg-page-subtle/70 dark:bg-page-subtle/20 border-y border-default py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <Badge variant="secondary" className="mb-2">
                  {locale === 'bn' ? 'ভর্তি চলছে' : 'Open for Enrollment'}
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-bold text-heading">
                  {locale === 'bn' ? 'আমাদের চলমান কোর্সসমূহ' : 'Available Courses'}
                </h2>
              </div>
              <Link href="/dashboard/enroll" className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
                {locale === 'bn' ? 'সরাসরি ভর্তি ফর্মে যান' : 'Go to Enrollment Form'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-64 w-full rounded-2xl" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-body-muted">
                  {locale === 'bn'
                    ? 'শীঘ্রই নতুন কোর্স যুক্ত করা হবে। তথ্যের জন্য হোয়াটসঅ্যাপে যোগাযোগ করুন।'
                    : 'New courses will be published soon. Contact us on WhatsApp for upcoming batches.'}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map((course) => {
                  const openBatches = (course.batches ?? []).filter((b) => b.status === 'active');
                  return (
                    <Card
                      key={course.id}
                      className="flex flex-col justify-between border-default hover:border-[var(--tp-course-accent)] transition-colors"
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <Badge variant="course">
                            <Calendar className="w-3 h-3 mr-1 inline" />
                            {course.allowanceDays} {locale === 'bn' ? 'দিনের অ্যাক্সেস' : 'days access'}
                          </Badge>
                          <Badge variant="outline">
                            {openBatches.length} {locale === 'bn' ? 'টি ব্যাচ' : 'batches'}
                          </Badge>
                        </div>
                        <CardTitle className="text-lg">
                          {locale === 'bn' && course.titleBn ? course.titleBn : course.title}
                        </CardTitle>
                        {course.description && (
                          <CardDescription className="line-clamp-3">{course.description}</CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="rounded-xl bg-page-subtle p-3 space-y-1.5 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-body-muted">
                              {locale === 'bn' ? 'মাসিক টিউশন ফি' : 'Tuition Fee'}
                            </span>
                            <span className="font-bold text-heading">৳{course.tuitionFeeBdt.toLocaleString()}</span>
                          </div>
                          {course.admissionFeeBdt > 0 && (
                            <div className="flex items-center justify-between text-xs text-body-muted">
                              <span>{locale === 'bn' ? 'ভর্তি ফি (এককালীন)' : 'Admission Fee (one-time)'}</span>
                              <span>৳{course.admissionFeeBdt.toLocaleString()}</span>
                            </div>
                          )}
                          {course.annualFeeEnabled && course.annualFeeBdt > 0 && (
                            <div className="flex items-center justify-between text-xs text-body-muted">
                              <span>
                                {locale === 'bn' ? 'বার্ষিক সেশন ও প্ল্যাটফর্ম ফি' : 'Annual Platform & Session Fee'}
                              </span>
                              <span>৳{course.annualFeeBdt.toLocaleString()}/yr</span>
                            </div>
                          )}
                        </div>

                        <Link
                          href={user ? `/dashboard/enroll?course=${course.id}` : `/register?next=${encodeURIComponent(`/dashboard/enroll?course=${course.id}`)}`}
                          className="block"
                        >
                          <Button className="w-full">
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            {locale === 'bn' ? 'এই কোর্সে ভর্তি হোন' : 'Enroll in This Course'}
                          </Button>
                        </Link>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* WhatsApp Support CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <Card className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/5 border-primary/20">
            <CardContent className="py-8 px-6 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-1 text-center md:text-left">
                <h3 className="text-xl font-bold text-heading">
                  {locale === 'bn' ? 'ভর্তি বা পেমেন্ট নিয়ে কোনো প্রশ্ন আছে?' : 'Have questions about enrollment or fees?'}
                </h3>
                <p className="text-sm text-body-muted">
                  {locale === 'bn'
                    ? 'আমাদের হেল্পলাইনে হোয়াটসঅ্যাপ মেসেজ করুন—আমরা দ্রুত সহায়তা করব ইন শা আল্লাহ।'
                    : 'Reach out to our support team on WhatsApp and we will assist you promptly.'}
                </p>
              </div>
              <a
                href="https://wa.me/8801841257770"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0"
              >
                <Button size="lg" variant="default" className="gap-2">
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp: +880 1841-257770
                </Button>
              </a>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-default bg-card py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-body-muted">
          <p>© {new Date().getFullYear()} তুমিও পারবে (Tumio Parbe). All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-heading transition-colors">
              {locale === 'bn' ? 'লগইন' : 'Sign In'}
            </Link>
            <Link href="/register" className="hover:text-heading transition-colors">
              {locale === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}
            </Link>
            <a
              href="https://wa.me/8801841257770"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-heading transition-colors"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
