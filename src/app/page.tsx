'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
  Play,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import Logo from '@/components/shared/logo';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';

interface PublicCourse {
  id: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  descriptionBn: string | null;
  tuitionFee: string | number;
  admissionFee: string | number;
  allowanceDays: number;
  annualFeeEnabled: boolean;
  annualFeeAmount: string | number;
  batches: Array<{ id: string; name: string; isVisible?: boolean }>;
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
      accentBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      tintGlow: 'from-emerald-500/8 to-transparent',
      title: locale === 'bn' ? 'লাইভ Google Meet ক্লাস' : 'Live Google Meet Classrooms',
      desc:
        locale === 'bn'
          ? 'ক্লাস শুরুর ১০ মিনিট আগে জয়েন বাটন চালু হয় এবং ক্লিক করলেই অটো অ্যাটেনডেন্স রেকর্ড হয়।'
          : 'Join buttons light up 10 minutes before class with automatic attendance tracking and instant link expiry.',
    },
    {
      icon: Headphones,
      accentBg: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
      tintGlow: 'from-violet-500/8 to-transparent',
      title: locale === 'bn' ? 'আবৃত্তি অডিও প্র্যাকটিস প্লেয়ার' : 'Recitation Audio Practice Player',
      desc:
        locale === 'bn'
          ? '0.5x–2.0x স্পিড কন্ট্রোল, ±৫ সেকেন্ড স্কিপ এবং A-B লুপ—বাসায় বসে আবৃত্তি চর্চার সেরা সঙ্গী।'
          : 'Variable speed (0.5x–2.0x), ±5s jump controls, and A-B section looping crafted for recitation practice.',
    },
    {
      icon: Receipt,
      accentBg: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
      tintGlow: 'from-pink-500/8 to-transparent',
      title: locale === 'bn' ? 'সহজ bKash পেমেন্ট ও রসিদ' : 'Instant bKash & PDF Receipts',
      desc:
        locale === 'bn'
          ? 'অ্যালাউন্স-ভিত্তিক টিউশন ফি, তাৎক্ষণিক bKash চেকআউট এবং যেকোনো সময় প্রিন্টযোগ্য রসিদ ডাউনলোড।'
          : 'Clean allowance-based tuition with instant bKash checkout and downloadable formal PDF/PNG receipts.',
    },
    {
      icon: ShieldCheck,
      accentBg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      tintGlow: 'from-sky-500/8 to-transparent',
      title: locale === 'bn' ? 'অভিভাবক ও শিক্ষক পোর্টাল' : 'Parent & Teacher Portals',
      desc:
        locale === 'bn'
          ? 'একটি অ্যাকাউন্ট থেকেই একাধিক সন্তানের ক্লাস, অ্যাটেনডেন্স, নোটিশ ও পেমেন্ট পরিচালনা করুন।'
          : 'Manage multiple children from one parent account while teachers get a focused batch and attendance hub.',
    },
  ];

  const steps = [
    {
      step: '01',
      color: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
      title: locale === 'bn' ? 'ফোন নম্বর দিয়ে অ্যাকাউন্ট খুলুন' : 'Create Account with Phone OTP',
      desc:
        locale === 'bn'
          ? 'অভিভাবক বা শিক্ষার্থী হিসেবে মাত্র ১ মিনিটে OTP ভেরিফাই করে রেজিস্ট্রেশন সম্পন্ন করুন।'
          : 'Verify your phone via OTP in under a minute as a parent or self-learner.',
    },
    {
      step: '02',
      color: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      title: locale === 'bn' ? 'পছন্দের কোর্স ও ব্যাচ বেছে নিন' : 'Pick Course & Batch Time',
      desc:
        locale === 'bn'
          ? 'ব্যাচের সময়সূচি দেখে অনলাইনে bKash-এর মাধ্যমে নিরাপদে এনরোলমেন্ট সম্পন্ন করুন।'
          : 'Choose a convenient weekly batch schedule and complete enrollment securely with bKash.',
    },
    {
      step: '03',
      color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      title: locale === 'bn' ? 'লাইভ ক্লাস ও অডিও প্র্যাকটিস শুরু করুন' : 'Join Live Classes & Practice',
      desc:
        locale === 'bn'
          ? 'ড্যাশবোর্ড থেকেই এক ক্লিকে লাইভ ক্লাসে যুক্ত হোন এবং আবৃত্তি অডিও শুনে অনুশীলন করুন।'
          : 'Join live Google Meet sessions in one click and practice recitation audio anytime.',
    },
  ];

  const courseAccents = [
    'from-sky-400 to-cyan-400',
    'from-pink-500 to-rose-400',
    'from-violet-500 to-indigo-400',
    'from-amber-400 to-orange-400',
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
    <div className="flex min-h-screen flex-col bg-[var(--tp-canvas)]">
      <main className="flex-1">
        {/* Hero Section */}
        <section
          className="relative overflow-hidden"
          style={{ background: 'var(--tp-auth-bg)' }}
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left Copy Column */}
              <div className="space-y-6 text-center lg:col-span-6 lg:text-left">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--tp-surface)] px-4 py-1.5 text-xs font-bold text-[var(--tp-cta)] shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  {locale === 'bn'
                    ? 'শিশু-কিশোরদের সৃজনশীল পারফর্মিং প্ল্যাটফর্ম'
                    : 'Creative Performing Arts Platform for Kids & Teens'}
                </div>

                <h1 className="text-3xl font-extrabold leading-[1.18] tracking-tight text-[var(--tp-ink)] sm:text-5xl lg:text-[52px]">
                  {locale === 'bn' ? (
                    <>
                      শিশুর আত্মবিশ্বাস ও{' '}
                      <span className="bg-gradient-to-r from-[#E6327C] to-[#0EA5E9] bg-clip-text text-transparent">
                        আবৃত্তি শিক্ষার
                      </span>{' '}
                      আনন্দময় ক্লাসরুম
                    </>
                  ) : (
                    <>
                      Where Young Voices Find{' '}
                      <span className="bg-gradient-to-r from-[#E6327C] to-[#0EA5E9] bg-clip-text text-transparent">
                        Confidence &amp; Stage Craft
                      </span>
                    </>
                  )}
                </h1>

                <p className="mx-auto max-w-xl text-base leading-relaxed text-[var(--tp-ink-muted)] sm:text-lg lg:mx-0">
                  {locale === 'bn'
                    ? 'লাইভ Google Meet ক্লাস, আবৃত্তি অনুশীলনের অডিও প্লেয়ার, অটো অ্যাটেনডেন্স এবং সহজ bKash পেমেন্ট—শিশুর শেখার পুরো জার্নি এখন এক জায়গাতেই।'
                    : 'Live Google Meet classrooms, interactive recitation audio practice, automated attendance, and seamless bKash tuition—everything parents and kids need in one place.'}
                </p>

                <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row lg:justify-start">
                  <Link href={primaryCtaHref} className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="h-12 w-full rounded-full px-8 text-[15px] font-bold sm:w-auto"
                    >
                      {primaryCtaLabel}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                  <a href="#courses" className="w-full sm:w-auto">
                    <Button
                      variant="secondary"
                      size="lg"
                      className="h-12 w-full rounded-full bg-[var(--tp-surface)] px-7 text-[15px] font-semibold text-[var(--tp-ink)] shadow-sm hover:bg-[var(--tp-surface-subtle)] sm:w-auto"
                    >
                      <BookOpen className="mr-2 h-4 w-4 text-[var(--tp-course-accent)]" />
                      {locale === 'bn' ? 'কোর্সসমূহ দেখুন' : 'Explore Courses'}
                    </Button>
                  </a>
                </div>

                {/* Quick Trust Highlights */}
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-[var(--tp-ink-muted)] lg:justify-start">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {locale === 'bn' ? 'লাইভ ক্লাস ও অটো অ্যাটেনডেন্স' : 'Live Classes & Auto Attendance'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    {locale === 'bn' ? 'এক অ্যাকাউন্টে একাধিক সন্তান' : 'Multi-Child Parent Account'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-pink-500" />
                    {locale === 'bn' ? 'তাৎক্ষণিক bKash রসিদ' : 'Instant bKash Receipts'}
                  </span>
                </div>
              </div>

              {/* Right Bespoke Illustration Stage */}
              <div className="relative lg:col-span-6">
                <div
                  className="relative overflow-hidden rounded-[2rem] bg-[var(--tp-surface)] p-2.5 sm:p-3"
                  style={{ boxShadow: 'var(--tp-shadow-auth), var(--tp-ring-subtle)' }}
                >
                  <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[1.5rem]">
                    <Image
                      src="/images/hero-recitation.jpg"
                      alt="Bangladeshi child reciting poetry joyfully on stage"
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-cover"
                    />
                  </div>

                  {/* Floating Live Class Pill */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      </span>
                      <span className="text-xs font-bold text-[var(--tp-ink)]">
                        {locale === 'bn' ? 'আবৃত্তি ও উপস্থাপনা লাইভ ব্যাচ' : 'Live Recitation & Stage Batches'}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-[11px] font-bold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                      <Play className="h-3 w-3 fill-current" />
                      {locale === 'bn' ? 'অডিও প্র্যাকটিস প্লেয়ার' : 'Audio Practice Player'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights — Borderless Elevated Bento */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-10 text-center space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--tp-course-accent)]">
              {locale === 'bn' ? 'কেন তুমিও পারবে?' : 'WHY TUMIO PARBE'}
            </p>
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)] sm:text-3xl">
              {locale === 'bn'
                ? 'শিশু ও অভিভাবকদের জন্য সাজানো আধুনিক লার্নিং অভিজ্ঞতা'
                : 'Thoughtfully Crafted for Kids, Parents & Teachers'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((item) => (
              <div
                key={item.title}
                className={`group relative overflow-hidden rounded-3xl bg-[var(--tp-surface)] p-6 transition-all duration-200 hover:-translate-y-1`}
                style={{ boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)' }}
              >
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b ${item.tintGlow}`}
                />
                <div className="relative space-y-3.5">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.accentBg}`}
                  >
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--tp-ink)]">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--tp-ink-muted)]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Courses Section — Surface Contrast Separation (No Harsh Borders) */}
        <section id="courses" className="bg-[var(--tp-surface-subtle)] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl space-y-9 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  {locale === 'bn' ? 'ভর্তি চলছে' : 'Open for Enrollment'}
                </span>
                <h2 className="text-2xl font-extrabold text-[var(--tp-ink)] sm:text-3xl">
                  {locale === 'bn' ? 'আমাদের চলমান কোর্সসমূহ' : 'Available Courses'}
                </h2>
              </div>
              <Link
                href="/dashboard/enroll"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--tp-cta)] hover:underline"
              >
                {locale === 'bn' ? 'সরাসরি ভর্তি ফর্মে যান' : 'Go to Enrollment Form'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-72 w-full rounded-3xl" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div
                className="rounded-3xl bg-[var(--tp-surface)] px-6 py-14 text-center text-[var(--tp-ink-muted)]"
                style={{ boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)' }}
              >
                {locale === 'bn'
                  ? 'শীঘ্রই নতুন কোর্স যুক্ত করা হবে। তথ্যের জন্য হোয়াটসঅ্যাপে যোগাযোগ করুন।'
                  : 'New courses will be published soon. Contact us on WhatsApp for upcoming batches.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {courses.map((course, idx) => {
                  const openBatches = (course.batches ?? []).filter((b) => b.isVisible !== false);
                  const tuition = Number(course.tuitionFee || 0);
                  const admission = Number(course.admissionFee || 0);
                  const annual = Number(course.annualFeeAmount || 0);
                  const accentBar = courseAccents[idx % courseAccents.length];
                  return (
                    <div
                      key={course.id}
                      className="flex flex-col justify-between overflow-hidden rounded-3xl bg-[var(--tp-surface)] transition-all duration-200 hover:-translate-y-1"
                      style={{ boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)' }}
                    >
                      <div>
                        <div className={`h-2 w-full bg-gradient-to-r ${accentBar}`} />
                        <div className="space-y-3 p-6">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge variant="course" className="rounded-full px-3 py-0.5 text-xs">
                              <Calendar className="mr-1 inline h-3 w-3" />
                              {course.allowanceDays} {locale === 'bn' ? 'দিনের অ্যাক্সেস' : 'days access'}
                            </Badge>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--tp-ink-muted)]">
                              <Users className="h-3 w-3" />
                              {openBatches.length} {locale === 'bn' ? 'টি ব্যাচ' : 'batches'}
                            </span>
                          </div>

                          <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">
                            {locale === 'bn' && course.nameBn ? course.nameBn : course.name}
                          </h3>

                          {(locale === 'bn' && course.descriptionBn ? course.descriptionBn : course.description) && (
                            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--tp-ink-muted)]">
                              {locale === 'bn' && course.descriptionBn ? course.descriptionBn : course.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-4 px-6 pb-6">
                        <div className="space-y-1.5 rounded-2xl bg-[var(--tp-surface-subtle)] p-4 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-[var(--tp-ink-muted)]">
                              {locale === 'bn' ? 'টিউশন ফি' : 'Tuition Fee'}
                            </span>
                            <span className="text-base font-extrabold text-[var(--tp-ink)]">
                              ৳{tuition.toLocaleString()}
                            </span>
                          </div>
                          {admission > 0 && (
                            <div className="flex items-center justify-between text-xs text-[var(--tp-ink-muted)]">
                              <span>{locale === 'bn' ? 'ভর্তি ফি (এককালীন)' : 'Admission Fee (one-time)'}</span>
                              <span className="font-semibold">৳{admission.toLocaleString()}</span>
                            </div>
                          )}
                          {course.annualFeeEnabled && annual > 0 && (
                            <div className="flex items-center justify-between text-xs text-[var(--tp-ink-muted)]">
                              <span>
                                {locale === 'bn' ? 'বার্ষিক সেশন ফি' : 'Annual Session Fee'}
                              </span>
                              <span className="font-semibold">৳{annual.toLocaleString()}/yr</span>
                            </div>
                          )}
                        </div>

                        <Link
                          href={
                            user
                              ? `/dashboard/enroll?course=${course.id}`
                              : `/register?course=${encodeURIComponent(course.id)}`
                          }
                          className="block"
                        >
                          <Button className="h-11 w-full rounded-full font-bold">
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                            {locale === 'bn' ? 'এখনই এনরোল করুন' : 'Enroll Now'}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* How It Works — 3 Simple Steps */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 text-center space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--tp-cta)]">
              {locale === 'bn' ? 'মাত্র ৩টি সহজ ধাপ' : '3 SIMPLE STEPS'}
            </p>
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)] sm:text-3xl">
              {locale === 'bn' ? 'যেভাবে ক্লাস শুরু করবেন' : 'How to Get Started'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((item) => (
              <div
                key={item.step}
                className="rounded-3xl bg-[var(--tp-surface)] p-6 space-y-3"
                style={{ boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)' }}
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-extrabold ${item.color}`}
                >
                  {item.step}
                </span>
                <h3 className="text-base font-bold text-[var(--tp-ink)]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--tp-ink-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* WhatsApp Support CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div
            className="overflow-hidden rounded-[2rem] p-7 sm:p-10"
            style={{
              background:
                'linear-gradient(135deg, rgba(230,50,124,0.10) 0%, rgba(14,165,233,0.12) 100%)',
              boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)',
            }}
          >
            <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
              <div className="space-y-1.5 text-center md:text-left">
                <h3 className="text-xl font-extrabold text-[var(--tp-ink)] sm:text-2xl">
                  {locale === 'bn'
                    ? 'ভর্তি বা পেমেন্ট নিয়ে কোনো প্রশ্ন আছে?'
                    : 'Have questions about enrollment or fees?'}
                </h3>
                <p className="text-sm text-[var(--tp-ink-muted)]">
                  {locale === 'bn'
                    ? 'আমাদের হেল্পলাইনে হোয়াটসঅ্যাপ মেসেজ করুন—আমরা দ্রুত সহায়তা করব ইন শা আল্লাহ।'
                    : 'Message our helpline on WhatsApp and we will assist you promptly.'}
                </p>
              </div>
              <a
                href="https://wa.me/8801841257770"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0"
              >
                <Button size="lg" className="h-12 gap-2 rounded-full px-7 font-bold">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp: +880 1841-257770
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--tp-surface)] py-8" style={{ boxShadow: '0 -1px 0 rgba(15,23,42,0.05)' }}>
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-[var(--tp-ink-muted)] sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo size="small" />
            <span>© {new Date().getFullYear()} তুমিও পারবে (Tumio Parbe)</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link href="/login" className="hover:text-[var(--tp-ink)] transition-colors">
              {locale === 'bn' ? 'লগ-ইন' : 'Log In'}
            </Link>
            <Link href="/register" className="hover:text-[var(--tp-ink)] transition-colors">
              {locale === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}
            </Link>
            <a
              href="https://wa.me/8801841257770"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--tp-ink)] transition-colors"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
