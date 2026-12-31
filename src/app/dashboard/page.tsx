'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Clock,
  CreditCard,
  ExternalLink,
  FolderOpen,
  Lock,
  MapPin,
  Phone,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { LiveClassBadge } from '@/components/classroom/live-class-badge';
import { EmergencyAccessModal } from '@/components/dashboard/emergency-access-modal';
import { cn } from '@/lib/utils';

interface EnrollmentPreview {
  id: string;
  student: { id: string; name: string; isSelf: boolean };
  course: { id: string; slug: string; name: string; nameBn: string | null };
  batch: { id: string; name: string; timingDisplay: string };
  accessState: {
    hasAccess: boolean;
    paidActive: boolean;
    emergencyActive: boolean;
    remainingDays: number;
    remainingHours: number;
    canUseEmergency: boolean;
  };
  latestAnnouncements: Array<{
    id: string;
    title: string;
    body: string;
    isPinned: boolean;
    createdAt: string;
  }>;
  latestResources: Array<{
    id: string;
    title: string;
    effectiveAt: string;
  }>;
}

interface OverviewResponse {
  summary: {
    childrenCount: number;
    activeCount: number;
    expiredCount: number;
  };
  children: Array<{ id: string; name: string; isSelf: boolean }>;
  enrollments: EnrollmentPreview[];
}

interface LiveSession {
  sessionId: string;
  status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
  effectiveStartAt: string;
  meetUrl: string | null;
}

export default function DashboardPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [liveByBatch, setLiveByBatch] = useState<Record<string, LiveSession | null>>({});
  const [loading, setLoading] = useState(true);
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('tp_dismissed_notices');
      if (saved) setDismissedNoticeIds(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const dismissNotice = (id: string) => {
    setDismissedNoticeIds((prev) => {
      const next = Array.from(new Set([...prev, id]));
      try {
        window.localStorage.setItem('tp_dismissed_notices', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const formatTimeAgo = (iso: string) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d`;
  };
  const [recentResources, setRecentResources] = useState<
    Array<{
      id: string;
      title: string;
      courseName: string;
      courseNameBn: string | null;
      publishedAt: string;
      attachments: Array<{ id: string; fileName: string; mediaType: string }>;
    }>
  >([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [emergencyEnrollmentId, setEmergencyEnrollmentId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/overview');
      if (res.ok) {
        setOverview(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    fetch('/api/dashboard/resources')
      .then((r) => (r.ok ? r.json() : { resources: [] }))
      .then((d) => setRecentResources((d.resources ?? []).slice(0, 4)))
      .catch(() => {});
  }, [loadOverview]);

  const enrollments = useMemo(() => overview?.enrollments ?? [], [overview]);

  useEffect(() => {
    const activeBatchIds = Array.from(
      new Set(enrollments.filter((e) => e.accessState.hasAccess).map((e) => e.batch.id))
    );
    if (activeBatchIds.length === 0) return;

    const poll = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(
          `/api/classroom/live-status?batchIds=${encodeURIComponent(activeBatchIds.join(','))}`
        );
        if (res.ok) {
          const data = await res.json();
          setLiveByBatch(data.sessions ?? {});
        }
      } catch {
        // silent retry on next poll
      }
    };

    void poll();
    const id = setInterval(poll, 25_000);
    return () => clearInterval(id);
  }, [enrollments]);

  const handleJoinLive = async (enrollmentId: string, sessionId: string) => {
    setJoiningId(enrollmentId);
    try {
      const res = await fetch(`/api/classroom/sessions/${sessionId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enrollmentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      if (data.meetUrl) {
        window.open(data.meetUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setJoiningId(null);
    }
  };

  const groupedClassrooms = useMemo(() => {
    const map = new Map<
      string,
      {
        primary: EnrollmentPreview;
        students: Array<{ id: string; name: string }>;
        allEnrollments: EnrollmentPreview[];
      }
    >();
    for (const enr of enrollments) {
      const key = `${enr.course.id}::${enr.batch.id}`;
      const existing = map.get(key);
      if (existing) {
        if (!existing.students.some((s) => s.id === enr.student.id)) {
          existing.students.push({ id: enr.student.id, name: enr.student.name });
        }
        existing.allEnrollments.push(enr);
        // Prefer an enrollment with active access as primary
        if (!existing.primary.accessState.hasAccess && enr.accessState.hasAccess) {
          existing.primary = enr;
        }
      } else {
        map.set(key, {
          primary: enr,
          students: [{ id: enr.student.id, name: enr.student.name }],
          allEnrollments: [enr],
        });
      }
    }
    return Array.from(map.values());
  }, [enrollments]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  const summary = overview?.summary ?? { childrenCount: 0, activeCount: 0, expiredCount: 0 };
  const childrenList = overview?.children ?? [];
  const isSelf = user?.accountType === 'self';

  return (
    <div className="space-y-7">
      {/* Live Child + Batch Interactive Preview Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xl font-extrabold text-[var(--tp-ink)]">
            {t.dashboard.yourClassrooms}
          </h3>
          <Link
            href="/dashboard/courses"
            className="text-sm font-bold text-[var(--tp-course-accent)] hover:underline"
          >
            {locale === 'bn' ? 'নতুন কোর্স যুক্ত করুন' : 'Enroll in a Course'}
          </Link>
        </div>

        {enrollments.length === 0 ? (
          <div className="tp-surface-card rounded-3xl p-10 text-center space-y-4">
            <p className="text-[var(--tp-ink-muted)]">{t.dashboard.noEnrollments}</p>
            <Link href="/dashboard/courses">
              <Button className="rounded-full px-7 font-bold">
                <BookOpen className="mr-1.5 h-4 w-4" /> {t.dashboard.browseCourses}
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {groupedClassrooms.map(({ primary: enr, students: cardStudents }) => {
              const live = liveByBatch[enr.batch.id];
              const isLiveOrStarting =
                enr.accessState.hasAccess &&
                live &&
                (live.status === 'live' || live.status === 'starting') &&
                Boolean(live.meetUrl);

              const courseTitle =
                locale === 'bn' && enr.course.nameBn ? enr.course.nameBn : enr.course.name;

              return (
                <article
                  key={`${enr.course.id}::${enr.batch.id}`}
                  className={cn(
                    'tp-surface-card tp-surface-card-hover flex flex-col overflow-hidden rounded-3xl',
                    isLiveOrStarting && 'tp-classroom-live ring-2 ring-[var(--tp-live-accent)]'
                  )}
                >
                  <div
                    className={cn(
                      'h-1.5 w-full',
                      isLiveOrStarting
                        ? 'bg-[var(--tp-live-accent)]'
                        : enr.accessState.hasAccess
                          ? 'bg-[var(--tp-course-accent)]'
                          : 'bg-orange-400'
                    )}
                  />
                  <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cardStudents.map((st) => (
                            <Badge key={st.id} variant="course" className="rounded-full">
                              {st.name}
                            </Badge>
                          ))}
                        </div>
                        <h4 className="text-lg font-extrabold text-[var(--tp-ink)]">
                          {courseTitle}
                        </h4>
                        <p className="text-xs font-medium text-[var(--tp-ink-muted)]">
                          {enr.batch.name}
                          {enr.batch.timingDisplay ? ` • ${enr.batch.timingDisplay}` : ''}
                        </p>
                      </div>

                      {isLiveOrStarting && live ? (
                        <LiveClassBadge
                          status={live.status}
                          effectiveStartAt={live.effectiveStartAt}
                        />
                      ) : enr.accessState.emergencyActive ? (
                        <Badge variant="warning">
                          <Clock className="mr-1 h-3 w-3" />
                          {enr.accessState.remainingHours}h ({t.dashboard.emergencyActiveBadge})
                        </Badge>
                      ) : enr.accessState.paidActive ? (
                        <Badge variant="success" className="tabular-nums">
                          {enr.accessState.remainingDays} {t.common.daysLeft}
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <Lock className="mr-1 h-3 w-3" /> {t.common.expired}
                        </Badge>
                      )}
                    </div>

                    {/* Locked Notice OR Latest Updates Preview */}
                    {!enr.accessState.hasAccess ? (
                      <div className="rounded-2xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        {t.dashboard.accessExpiredNotice}
                      </div>
                    ) : (() => {
                        const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
                        const latestNotice = enr.latestAnnouncements.find(
                          (a) =>
                            !dismissedNoticeIds.includes(a.id) &&
                            Date.now() - new Date(a.createdAt).getTime() <= SEVEN_DAYS_MS
                        );
                        const latestResource = enr.latestResources[0] ?? null;

                        if (!latestNotice && !latestResource) return null;

                        return (
                          <div className="space-y-1.5">
                            {latestNotice && (
                              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--tp-surface-subtle)] px-3 py-2 text-xs">
                                <div className="flex min-w-0 items-center gap-2">
                                  <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--tp-cta)]" />
                                  <span className="truncate font-semibold text-[var(--tp-ink)]">
                                    {latestNotice.title}
                                  </span>
                                  <span className="shrink-0 text-[10px] font-medium text-[var(--tp-ink-muted)]">
                                    {formatTimeAgo(latestNotice.createdAt)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => dismissNotice(latestNotice.id)}
                                  aria-label="Dismiss notice"
                                  className="shrink-0 rounded-full p-0.5 text-[var(--tp-ink-muted)] transition-colors hover:bg-black/8 hover:text-[var(--tp-ink)] dark:hover:bg-white/10"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}

                            {latestResource && (
                              <Link
                                href={`/resources/${latestResource.id}`}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--tp-surface-subtle)] px-3 py-2 text-xs transition-colors hover:bg-[var(--tp-resource-soft)]/70"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--tp-resource-accent)]" />
                                  <span className="truncate font-semibold text-[var(--tp-ink)]">
                                    {latestResource.title}
                                  </span>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--tp-ink-muted)]" />
                              </Link>
                            )}
                          </div>
                        );
                      })()}

                    {/* Actions */}
                    <div className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row">
                      {isLiveOrStarting && live && (
                        <Button
                          className="flex-1 rounded-full bg-[var(--tp-live-accent)] font-bold text-white hover:opacity-95 shadow-none"
                          onClick={() => handleJoinLive(enr.id, live.sessionId)}
                          disabled={joiningId === enr.id}
                        >
                          <Video className="mr-2 h-4 w-4" />
                          {t.dashboard.joinLiveClass}
                        </Button>
                      )}

                      {enr.accessState.hasAccess ? (
                        <>
                          <Link
                            href={`/dashboard/classrooms/${enr.id}`}
                            className="flex-1"
                          >
                            <Button
                              variant={isLiveOrStarting ? 'outline' : 'default'}
                              className="w-full rounded-full font-bold"
                            >
                              {t.dashboard.enterClassroom}
                              <ArrowRight className="ml-1.5 h-4 w-4" />
                            </Button>
                          </Link>
                          {enr.accessState.remainingDays <= 5 && (
                            <Link href={`/dashboard/enroll?renew=${enr.id}`}>
                              <Button variant="secondary" className="w-full rounded-full sm:w-auto">
                                {t.dashboard.renewNow}
                              </Button>
                            </Link>
                          )}
                        </>
                      ) : (
                        <div className="flex w-full flex-col gap-2">
                          <Link href={`/dashboard/enroll?renew=${enr.id}`} className="w-full">
                            <Button className="w-full rounded-full font-bold">
                              <CreditCard className="mr-1.5 h-4 w-4" />
                              {t.dashboard.makePayment}
                            </Button>
                          </Link>
                          {enr.accessState.canUseEmergency && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full rounded-full text-xs text-amber-700 dark:text-amber-300"
                              onClick={() => setEmergencyEnrollmentId(enr.id)}
                            >
                              <Clock className="mr-1.5 h-3.5 w-3.5" />
                              {t.dashboard.emergencyAccessBtn}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Latest Resources Card (right after classrooms) */}
      <section className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-resource-soft)] text-[var(--tp-resource-accent)]">
              <FolderOpen className="h-4 w-4" />
            </div>
            <h2 className="text-base font-extrabold text-[var(--tp-ink)]">
              {locale === 'bn' ? 'সাম্প্রতিক রিসোর্স' : 'Latest Resources'}
            </h2>
          </div>
          <Link
            href="/dashboard/resources"
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--tp-resource-accent)] hover:underline"
          >
            <span>{locale === 'bn' ? 'সব দেখুন' : 'View all'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentResources.length === 0 ? (
          <p className="rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-5 text-center text-xs text-[var(--tp-ink-muted)]">
            {locale === 'bn'
              ? 'এখনো কোনো রিসোর্স শেয়ার করা হয়নি।'
              : 'No resources shared yet. Notes, audio, and PDFs will appear here.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recentResources.map((r) => (
              <Link
                key={r.id}
                href={`/resources/${r.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--tp-surface-subtle)] p-3.5 transition-colors hover:bg-[var(--tp-resource-soft)]/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--tp-ink)]">{r.title}</p>
                  <p className="truncate text-xs text-[var(--tp-ink-muted)]">
                    {locale === 'bn' && r.courseNameBn ? r.courseNameBn : r.courseName} •{' '}
                    {r.attachments.length} file{r.attachments.length === 1 ? '' : 's'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Color-Coded Bento Summary Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card 1: Payments / Access Status (Tangerine) */}
        <div className="rounded-3xl bg-[var(--tp-payment-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-orange-500/20 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500/15 text-[var(--tp-payment-accent)]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                {summary.expiredCount}
              </p>
              <p className="text-sm font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'রিনিউ দরকার' : 'Renewals Due'}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--tp-surface)]/80 px-4 py-3 text-sm text-[var(--tp-ink-muted)]">
            {summary.expiredCount > 0
              ? locale === 'bn'
                ? `${summary.expiredCount}টি ক্লাসরুমের অ্যাক্সেস শেষ হয়েছে — পেমেন্ট করে আবার চালু করুন।`
                : `${summary.expiredCount} classroom(s) need renewal to unlock live classes & resources.`
              : locale === 'bn'
                ? 'সবগুলো সাবস্ক্রিপশন অ্যাক্টিভ আছে! নিশ্চিন্তে ক্লাস করুন।'
                : 'All active classrooms are up to date. View payment history & receipts anytime.'}
          </div>
          <Link href="/dashboard/payments" className="mt-auto">
            <Button className="w-full rounded-2xl bg-orange-500 font-bold text-white hover:bg-orange-600 shadow-none">
              <CreditCard className="mr-2 h-4 w-4" />
              {locale === 'bn' ? 'পেমেন্ট ও রিসিট দেখুন' : 'Payments & Receipts'}
            </Button>
          </Link>
        </div>

        {/* Card 2: Children / Learner Profile (Lavender) */}
        <div className="rounded-3xl bg-[var(--tp-student-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-purple-500/20 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-500/15 text-[var(--tp-student-accent)]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                {summary.childrenCount}
              </p>
              <p className="text-sm font-semibold text-[var(--tp-ink-muted)]">
                {isSelf
                  ? locale === 'bn'
                    ? 'সক্রিয় প্রোফাইল'
                    : 'Learner Profile'
                  : locale === 'bn'
                    ? 'নিবন্ধিত সন্তান'
                    : 'Registered Children'}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--tp-surface)]/80 px-4 py-3 text-sm text-[var(--tp-ink)] flex flex-wrap gap-2">
            {childrenList.length > 0 ? (
              childrenList.map((child) => (
                <span
                  key={child.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tp-student-soft)] px-3 py-1 text-xs font-semibold text-[var(--tp-student-accent)]"
                >
                  <User className="h-3 w-3" /> {child.name}
                </span>
              ))
            ) : (
              <span className="text-[var(--tp-ink-muted)]">
                {locale === 'bn'
                  ? 'নতুন কোর্সে ভর্তি হতে সন্তান যুক্ত করুন।'
                  : 'Add a child profile to get started.'}
              </span>
            )}
          </div>
          <Link href={isSelf ? '/dashboard/account' : '/dashboard/students'} className="mt-auto">
            <Button className="w-full rounded-2xl bg-purple-600 font-bold text-white hover:bg-purple-700 shadow-none">
              <Users className="mr-2 h-4 w-4" />
              {isSelf
                ? locale === 'bn'
                  ? 'আমার প্রোফাইল'
                  : 'Manage Profile'
                : locale === 'bn'
                  ? 'সন্তান ম্যানেজ করুন'
                  : 'Manage Children'}
            </Button>
          </Link>
        </div>

        {/* Card 3: Enrolled Courses (Sky) */}
        <div className="rounded-3xl bg-[var(--tp-course-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-sky-500/20 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-[var(--tp-course-accent)]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                {summary.activeCount}
              </p>
              <p className="text-sm font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'অ্যাক্টিভ ক্লাসরুম' : 'Active Classrooms'}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--tp-surface)]/80 px-4 py-3 text-sm text-[var(--tp-ink-muted)]">
            {enrollments.length > 0 ? (
              <p className="font-semibold text-[var(--tp-ink)]">
                {Array.from(
                  new Set(
                    enrollments.map((e) =>
                      locale === 'bn' && e.course.nameBn ? e.course.nameBn : e.course.name
                    )
                  )
                ).join(' • ')}
              </p>
            ) : (
              <span>
                {locale === 'bn' ? 'এখনো কোনো কোর্সে ভর্তি হননি।' : 'No courses enrolled yet.'}
              </span>
            )}
          </div>
          <Link href="/dashboard/courses" className="mt-auto">
            <Button className="w-full rounded-2xl bg-sky-500 font-bold text-white hover:bg-sky-600 shadow-none">
              <BookOpen className="mr-2 h-4 w-4" />
              {locale === 'bn' ? 'সব কোর্স দেখুন' : 'Browse Courses'}
            </Button>
          </Link>
        </div>

        {/* Card 4: Your Profile (Bubblegum) */}
        <div className="rounded-3xl bg-[var(--tp-profile-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-pink-500/20 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pink-500/15 text-[var(--tp-cta)]">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold text-[var(--tp-ink)]">
                {user?.name || 'Account'}
              </p>
              <p className="text-sm font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'আপনার প্রোফাইল' : 'Your Profile'}
              </p>
            </div>
          </div>
          <div className="space-y-1.5 rounded-2xl bg-[var(--tp-surface)]/80 px-4 py-3 text-xs text-[var(--tp-ink-muted)]">
            <p className="flex items-center gap-2 text-[var(--tp-ink)] font-medium">
              <Phone className="h-3.5 w-3.5 text-[var(--tp-cta)]" /> {user?.phone}
            </p>
            {user?.district && (
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[var(--tp-cta)]" /> {user.district}
              </p>
            )}
            {user?.facebookProfile && (
              <a
                href={user.facebookProfile}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sky-600 hover:underline dark:text-sky-400"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Facebook Profile
              </a>
            )}
          </div>
          <Link href="/dashboard/account" className="mt-auto">
            <Button className="w-full rounded-2xl font-bold shadow-none">
              <User className="mr-2 h-4 w-4" />
              {locale === 'bn' ? 'প্রোফাইল এডিট করুন' : 'Edit Profile'}
            </Button>
          </Link>
        </div>
      </div>

      {emergencyEnrollmentId && (
        <EmergencyAccessModal
          enrollmentId={emergencyEnrollmentId}
          open={Boolean(emergencyEnrollmentId)}
          onOpenChange={(open) => !open && setEmergencyEnrollmentId(null)}
          onActivated={() => void loadOverview()}
        />
      )}
    </div>
  );
}
