'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Headphones,
  MessageCircle,
  Play,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import Logo from '@/components/shared/logo';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';

interface PublicCourse {
  id: string;
  slug: string;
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
      surface: 'bg-[var(--tp-live-soft)]',
      iconColor: 'text-[var(--tp-live-accent)]',
      title: locale === 'bn' ? 'লাইভ Google Meet ক্লাস' : 'Live Google Meet Classrooms',
      desc:
        locale === 'bn'
          ? 'ক্লাস শুরুর ১০ মিনিট আগে জয়েন বাটন চালু হয় এবং ক্লিক করলেই অটো অ্যাটেনডেন্স রেকর্ড হয়।'
          : 'Join buttons light up 10 minutes before class with automatic attendance and instant link expiry.',
    },
    {
      icon: Headphones,
      surface: 'bg-[var(--tp-resource-soft)]',
      iconColor: 'text-[var(--tp-resource-accent)]',
      title: locale === 'bn' ? 'আবৃত্তি অডিও প্র্যাকটিস' : 'Recitation Audio Practice',
      desc:
        locale === 'bn'
          ? '0.5x–2.0x স্পিড কন্ট্রোল, ±৫ সেকেন্ড স্কিপ এবং A-B লুপ—বাসায় বসে চর্চার সেরা সঙ্গী।'
          : 'Variable speed (0.5x–2.0x), ±5s jump controls, and A-B section looping for recitation practice.',
    },
    {
      icon: Receipt,
      surface: 'bg-[var(--tp-coupon-soft)]',
      iconColor: 'text-[var(--tp-coupon-accent)]',
      title: locale === 'bn' ? 'সহজ bKash পেমেন্ট ও রিসিট' : 'Instant bKash & Receipts',
      desc:
        locale === 'bn'
          ? 'অ্যালাউন্স-ভিত্তিক টিউশন ফি, তাৎক্ষণিক bKash চেকআউট এবং যেকোনো সময় প্রিন্টযোগ্য রিসিট।'
          : 'Clear allowance-based tuition with instant bKash checkout and downloadable formal receipts.',
    },
    {
      icon: ShieldCheck,
      surface: 'bg-[var(--tp-course-soft)]',
      iconColor: 'text-[var(--tp-course-accent)]',
      title: locale === 'bn' ? 'অভিভাবক ও শিক্ষক পোর্টাল' : 'Parent & Teacher Portals',
      desc:
        locale === 'bn'
          ? 'একটি অ্যাকাউন্ট থেকেই একাধিক সন্তানের ক্লাস, অ্যাটেনডেন্স, নোটিশ ও পেমেন্ট পরিচালনা করুন।'
          : 'Manage multiple children from one account while teachers get a focused batch & attendance hub.',
    },
  ];

  const steps = [
    {
      step: '01',
      color: 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]',
      title: locale === 'bn' ? 'WhatsApp নম্বর দিয়ে অ্যাকাউন্ট' : 'Register with WhatsApp Number',
      desc:
        locale === 'bn'
          ? 'অভিভাবক বা শিক্ষার্থী হিসেবে মাত্র ১ মিনিটে OTP ভেরিফাই করে রেজিস্ট্রেশন সম্পন্ন করুন।'
          : 'Verify your WhatsApp number via OTP in under a minute as a parent or self-learner.',
    },
    {
      step: '02',
      color: 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]',
      title: locale === 'bn' ? 'কোর্স ও ব্যাচ বেছে নিন' : 'Pick Course & Batch Time',
      desc:
        locale === 'bn'
          ? 'ব্যাচের সময়সূচি দেখে অনলাইনে bKash-এর মাধ্যমে নিরাপদে ভর্তি সম্পন্ন করুন।'
          : 'Choose a weekly batch schedule and complete enrollment securely with bKash.',
    },
    {
      step: '03',
      color: 'bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)]',
      title: locale === 'bn' ? 'লাইভ ক্লাস ও প্র্যাকটিস শুরু' : 'Join Live Classes & Practice',
      desc:
        locale === 'bn'
          ? 'ড্যাশবোর্ড থেকেই এক ক্লিকে লাইভ ক্লাসে যুক্ত হোন এবং অডিও শুনে অনুশীলন করুন।'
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
        {/* Band 1: Atmospheric Hero */}
        <section
          className="relative overflow-hidden"
          style={{ background: 'var(--tp-auth-bg)' }}
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-22">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-6 text-center lg:col-span-6 lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--tp-surface)] px-4 py-1.5 text-xs font-bold text-[var(--tp-cta)] shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  {locale === 'bn'
                    ? 'শিশু-কিশোরদের সৃজনশীল পারফর্মিং প্ল্যাটফর্ম'
                    : 'Creative Performing Arts Platform for Kids & Teens'}
                </span>

                <h1 className="text-3xl font-extrabold leading-[1.16] tracking-tight text-[var(--tp-ink)] sm:text-5xl lg:text-[54px]">
                  {locale === 'bn' ? (
                    <>
                      শিশুর আত্মবিশ্বাস ও আবৃত্তি শিক্ষার{' '}
                      <span className="bg-linear-to-r from-[#E6327C] to-[#0EA5E9] bg-clip-text text-transparent">
                        আনন্দময় ক্লাসরুম
                      </span>
                    </>
                  ) : (
                    <>
                      Where Young Voices Find{' '}
                      <span className="bg-linear-to-r from-[#E6327C] to-[#0EA5E9] bg-clip-text text-transparent">
                        Confidence &amp; Stage Craft
                      </span>
                    </>
                  )}
                </h1>

                <p className="mx-auto max-w-xl text-base leading-relaxed text-[var(--tp-ink-muted)] sm:text-lg lg:mx-0">
                  {locale === 'bn'
                    ? 'লাইভ Google Meet ক্লাস, আবৃত্তি অনুশীলনের অডিও প্লেয়ার, অটো অ্যাটেনডেন্স এবং সহজ bKash পেমেন্ট—শিশুর শেখার পুরো জার্নি এখন এক জায়গাতেই।'
                    : 'Live Google Meet classrooms, interactive recitation audio practice, automated attendance, and seamless bKash tuition—all in one joyful space.'}
                </p>

                <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row lg:justify-start">
                  <Link href={primaryCtaHref} className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="h-12 w-full rounded-full px-8 text-[15px] font-bold sm:w-auto"
                    >
                      {primaryCtaLabel}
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

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-[var(--tp-ink-muted)] lg:justify-start">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {locale === 'bn' ? 'লাইভ ক্লাস ও অটো হাজিরা' : 'Live Classes & Auto Attendance'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    {locale === 'bn' ? 'এক অ্যাকাউন্টে একাধিক সন্তান' : 'Multi-Child Account'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-pink-500" />
                    {locale === 'bn' ? 'তাৎক্ষণিক bKash রিসিট' : 'Instant bKash Receipts'}
                  </span>
                </div>
              </div>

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
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tp-resource-soft)] px-3 py-1 text-[11px] font-bold text-[var(--tp-resource-accent)]">
                      <Play className="h-3 w-3 fill-current" />
                      {locale === 'bn' ? 'অডিও প্র্যাকটিস প্লেয়ার' : 'Audio Practice Player'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Band 2: Why Choose Tumio Parbe — Soft Pastel Borderless Tiles */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-10 text-center space-y-2">
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)] sm:text-3xl">
              {locale === 'bn'
                ? 'কেন অভিভাবকরা তুমিও পারবে বেছে নেন'
                : 'Why Choose Tumio Parbe?'}
            </h2>
            <p className="mx-auto max-w-2xl text-sm text-[var(--tp-ink-muted)] sm:text-base">
              {locale === 'bn'
                ? 'শিশুদের উপযোগী রঙিন ইন্টারফেস ও অভিভাবকদের জন্য ঝামেলামুক্ত ম্যানেজমেন্ট—সব এক প্ল্যাটফর্মে।'
                : 'A playful, calm space built for kids to practice confidently and parents to stay informed.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((item) => (
              <div
                key={item.title}
                className={`rounded-3xl p-6 space-y-3.5 transition-transform hover:-translate-y-0.5 ${item.surface}`}
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tp-surface)] shadow-sm ${item.iconColor}`}>
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-[var(--tp-ink)]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--tp-ink-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Band 3: Courses — Tonal Surface Contrast Band */}
        <section id="courses" className="bg-[var(--tp-surface-subtle)] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl space-y-9 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <span className="inline-flex items-center rounded-full bg-[var(--tp-course-soft)] px-3 py-1 text-xs font-bold text-[var(--tp-course-accent)]">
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
              <div className="tp-surface-card rounded-3xl px-6 py-14 text-center text-[var(--tp-ink-muted)]">
                {locale === 'bn'
                  ? 'শীঘ্রই নতুন কোর্স যুক্ত করা হবে। তথ্যের জন্য WhatsApp-এ যোগাযোগ করুন।'
                  : 'New courses will be published soon. Message us on WhatsApp for upcoming batches.'}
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
                      className="tp-surface-card flex flex-col justify-between overflow-hidden rounded-3xl transition-transform hover:-translate-y-0.5"
                    >
                      <div>
                        <div className={`h-2 w-full bg-linear-to-r ${accentBar}`} />
                        <div className="space-y-3 p-6">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge variant="course" className="rounded-full px-3 py-0.5 text-xs tabular-nums">
                              <Calendar className="mr-1 inline h-3 w-3" />
                              {course.allowanceDays} {locale === 'bn' ? 'দিনের অ্যাক্সেস' : 'days access'}
                            </Badge>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--tp-ink-muted)]">
                              <Users className="h-3 w-3" />
                              {openBatches.length} {locale === 'bn' ? 'টি ব্যাচ' : 'batches'}
                            </span>
                          </div>

                          <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">
                            {locale === 'bn' && course.nameBn ? course.nameBn : course.name}
                          </h3>

                          {(locale === 'bn' && course.descriptionBn
                            ? course.descriptionBn
                            : course.description) && (
                            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--tp-ink-muted)]">
                              {locale === 'bn' && course.descriptionBn
                                ? course.descriptionBn
                                : course.description}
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
                            <span className="text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                              ৳{tuition.toLocaleString()}
                            </span>
                          </div>
                          {admission > 0 && (
                            <div className="flex items-center justify-between text-xs text-[var(--tp-ink-muted)]">
                              <span>{locale === 'bn' ? 'ভর্তি ফি (এককালীন)' : 'Admission Fee'}</span>
                              <span className="font-semibold tabular-nums">৳{admission.toLocaleString()}</span>
                            </div>
                          )}
                          {course.annualFeeEnabled && annual > 0 && (
                            <div className="flex items-center justify-between text-xs text-[var(--tp-ink-muted)]">
                              <span>{locale === 'bn' ? 'বার্ষিক সেশন ফি' : 'Annual Session Fee'}</span>
                              <span className="font-semibold tabular-nums">৳{annual.toLocaleString()}/yr</span>
                            </div>
                          )}
                        </div>

                        <Link
                          href={
                            user
                              ? `/dashboard/enroll?course=${encodeURIComponent(course.slug)}`
                              : `/register?course=${encodeURIComponent(course.slug)}`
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

        {/* Band 4: How It Works (3-Step Sequence — inspired by Velour & Comb / SetSpace) */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-10 text-center space-y-2">
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)] sm:text-3xl">
              {locale === 'bn' ? 'মাত্র ৩টি সহজ ধাপে শুরু করুন' : 'How to Get Started'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((item) => (
              <div
                key={item.step}
                className="tp-surface-card rounded-3xl p-6 space-y-3"
              >
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-extrabold tabular-nums ${item.color}`}>
                  {item.step}
                </span>
                <h3 className="text-base font-extrabold text-[var(--tp-ink)]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--tp-ink-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Band 5: Signature Bubblegum-to-Purple CTA Strip (from original Tumio Parbe site) */}
        <section
          id="support"
          className="bg-linear-to-r from-[#E6327C] via-[#C026D3] to-[#7C3AED] py-16 text-white"
        >
          <div className="mx-auto max-w-4xl px-4 text-center space-y-5 sm:px-6">
            <h2 className="text-2xl font-extrabold sm:text-4xl">
              {locale === 'bn' ? 'শেখার শুরু হোক আজই!' : 'Ready to start learning?'}
            </h2>
            <p className="mx-auto max-w-xl text-sm text-white/90 sm:text-base">
              {locale === 'bn'
                ? 'ভর্তি, ব্যাচ সময়সূচি বা পেমেন্ট নিয়ে কোনো প্রশ্ন থাকলে সরাসরি আমাদের WhatsApp হেল্পলাইনে মেসেজ করুন।'
                : 'Join families already learning with Tumio Parbe, or reach us directly on WhatsApp anytime.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link href={primaryCtaHref}>
                <Button size="lg" className="h-12 rounded-full bg-white px-8 font-bold text-[#E6327C] hover:bg-white/95 shadow-lg">
                  {primaryCtaLabel}
                </Button>
              </Link>
              <a
                href="https://wa.me/8801841257770"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/50 bg-white/10 px-7 font-bold text-white hover:bg-white/20"
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  WhatsApp: +880 1841-257770
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Structured Footer */}
      <footer className="bg-[#0B0F1A] py-12 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <Logo size="small" />
              <p className="text-xs leading-relaxed text-slate-400">
                {locale === 'bn'
                  ? 'শিশু-কিশোরদের জন্য আধুনিক ও আনন্দময় পারফর্মিং আর্টস প্ল্যাটফর্ম।'
                  : 'Empowering kids & teens across Bangladesh with recitation and performing arts.'}
              </p>
            </div>
            <div className="space-y-2 text-sm">
              <p className="font-bold text-white">{locale === 'bn' ? 'দ্রুত লিংক' : 'Quick Links'}</p>
              <div className="flex flex-col gap-1.5 text-xs text-slate-400">
                <a href="#courses" className="hover:text-white">{locale === 'bn' ? 'কোর্সসমূহ' : 'All Courses'}</a>
                <Link href="/dashboard" className="hover:text-white">{locale === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard'}</Link>
                <Link href="/login" className="hover:text-white">{locale === 'bn' ? 'লগ-ইন' : 'Log In'}</Link>
                <Link href="/register" className="hover:text-white">{locale === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}</Link>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <p className="font-bold text-white">{locale === 'bn' ? 'পোর্টাল' : 'Portals'}</p>
              <div className="flex flex-col gap-1.5 text-xs text-slate-400">
                <Link href="/dashboard" className="hover:text-white">Parent / Learner Portal</Link>
                <Link href="/teacher" className="hover:text-white">Teacher Portal</Link>
                <Link href="/admin" className="hover:text-white">Admin Console</Link>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <p className="font-bold text-white">{locale === 'bn' ? 'যোগাযোগ' : 'Contact Us'}</p>
              <div className="space-y-1.5 text-xs text-slate-400">
                <p>noreply@tumioparbe.com</p>
                <a href="https://wa.me/8801841257770" className="block hover:text-white">
                  WhatsApp: +880 1841-257770
                </a>
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-slate-800 pt-6 text-center text-xs text-slate-500">
            © {new Date().getFullYear()} তুমিও পারবে (Tumio Parbe). All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
