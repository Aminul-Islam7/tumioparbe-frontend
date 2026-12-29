'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  CreditCard,
  Lock,
  Sparkles,
  Users,
  Video,
  Receipt,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { LiveClassBadge } from '@/components/classroom/live-class-badge';
import { EmergencyAccessModal } from '@/components/dashboard/emergency-access-modal';
import { cn } from '@/lib/utils';

interface EnrollmentCardData {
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
  const [enrollments, setEnrollments] = useState<EnrollmentCardData[]>([]);
  const [liveByBatch, setLiveByBatch] = useState<Record<string, LiveSession | null>>({});
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [emergencyEnrollmentId, setEmergencyEnrollmentId] = useState<string | null>(null);

  const loadEnrollments = useCallback(async () => {
    try {
      const res = await fetch('/api/enrollments');
      const data = await res.json();
      setEnrollments(data.enrollments ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments]);

  // Poll live status every 20s for real-time glowing classroom cards without page reload
  useEffect(() => {
    const activeBatchIds = Array.from(
      new Set(enrollments.filter((e) => e.accessState.hasAccess).map((e) => e.batch.id))
    );
    if (activeBatchIds.length === 0) return;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/classroom/live-status?batchIds=${encodeURIComponent(activeBatchIds.join(','))}`
        );
        if (res.ok) {
          const data = await res.json();
          setLiveByBatch(data.sessions ?? {});
        }
      } catch {
        // silent retry on next interval
      }
    };

    void poll();
    const id = setInterval(poll, 20_000);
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

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
      {/* Header + Quick Nav Pills */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t.dashboard.welcome}
            {user ? `, ${user.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.dashboard.yourClassrooms}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/courses">
            <Button variant="outline" size="sm">
              <BookOpen className="mr-1.5 h-4 w-4" /> {t.nav.courses}
            </Button>
          </Link>
          <Link href="/dashboard/students">
            <Button variant="outline" size="sm">
              <Users className="mr-1.5 h-4 w-4" /> {t.nav.students}
            </Button>
          </Link>
          <Link href="/dashboard/payments">
            <Button variant="outline" size="sm">
              <Receipt className="mr-1.5 h-4 w-4" /> {t.nav.payments}
            </Button>
          </Link>
          <Link href="/dashboard/memberships">
            <Button variant="outline" size="sm">
              <Award className="mr-1.5 h-4 w-4" /> {t.nav.memberships}
            </Button>
          </Link>
        </div>
      </div>

      {/* Classroom Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : enrollments.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <p className="text-muted-foreground">{t.dashboard.noEnrollments}</p>
          <Link href="/dashboard/courses">
            <Button>
              <Sparkles className="mr-1.5 h-4 w-4" /> {t.dashboard.browseCourses}
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {enrollments.map((enr) => {
            const live = liveByBatch[enr.batch.id];
            const isLiveOrStarting =
              enr.accessState.hasAccess &&
              live &&
              (live.status === 'live' || live.status === 'starting') &&
              Boolean(live.meetUrl);

            const courseTitle =
              locale === 'bn' && enr.course.nameBn ? enr.course.nameBn : enr.course.name;

            return (
              <Card
                key={enr.id}
                className={cn(
                  'flex flex-col transition-all',
                  isLiveOrStarting && 'classroom-card-live border-[color:var(--domain-live-border)]'
                )}
              >
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="course">{enr.student.name}</Badge>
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
                      <Badge variant="success">
                        {enr.accessState.remainingDays} {t.common.daysLeft}
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <Lock className="mr-1 h-3 w-3" /> {t.common.expired}
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl">{courseTitle}</CardTitle>
                  <CardDescription>
                    {enr.batch.name}
                    {enr.batch.timingDisplay ? ` • ${enr.batch.timingDisplay}` : ''}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-1 space-y-3">
                  {!enr.accessState.hasAccess && (
                    <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                      {t.dashboard.accessExpiredNotice}
                    </div>
                  )}

                  {isLiveOrStarting && live && (
                    <Button
                      className="w-full bg-[color:var(--domain-live)] text-white hover:opacity-95"
                      onClick={() => handleJoinLive(enr.id, live.sessionId)}
                      disabled={joiningId === enr.id}
                    >
                      <Video className="mr-2 h-4 w-4" />
                      {t.dashboard.joinLiveClass}
                    </Button>
                  )}
                </CardContent>

                <CardFooter className="flex flex-col gap-2">
                  {enr.accessState.hasAccess ? (
                    <div className="flex w-full gap-2">
                      <Link href={`/dashboard/classrooms/${enr.id}`} className="flex-1">
                        <Button className="w-full" variant={isLiveOrStarting ? 'outline' : 'default'}>
                          {t.dashboard.enterClassroom} <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      </Link>
                      {enr.accessState.remainingDays <= 5 && (
                        <Link href={`/dashboard/enroll?renew=${enr.id}`}>
                          <Button variant="secondary" size="sm">
                            {t.dashboard.renewNow}
                          </Button>
                        </Link>
                      )}
                    </div>
                  ) : (
                    <>
                      <Link href={`/dashboard/enroll?renew=${enr.id}`} className="w-full">
                        <Button className="w-full">
                          <CreditCard className="mr-1.5 h-4 w-4" />
                          {t.dashboard.makePayment}
                        </Button>
                      </Link>
                      {enr.accessState.canUseEmergency && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-xs text-amber-700 dark:text-amber-300"
                          onClick={() => setEmergencyEnrollmentId(enr.id)}
                        >
                          <Clock className="mr-1.5 h-3.5 w-3.5" />
                          {t.dashboard.emergencyAccessBtn}
                        </Button>
                      )}
                    </>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {emergencyEnrollmentId && (
        <EmergencyAccessModal
          enrollmentId={emergencyEnrollmentId}
          open={Boolean(emergencyEnrollmentId)}
          onOpenChange={(open) => !open && setEmergencyEnrollmentId(null)}
          onActivated={() => void loadEnrollments()}
        />
      )}
    </div>
  );
}
