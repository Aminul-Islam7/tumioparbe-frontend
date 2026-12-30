'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  FolderOpen,
  Play,
  Square,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { LiveClassBadge } from '@/components/classroom/live-class-badge';
import { cn } from '@/lib/utils';

interface TeacherBatch {
  id: string;
  courseId: string;
  name: string;
  courseName: string;
  courseNameBn: string | null;
  timingDisplay: string;
  studentCount: number;
  liveSession: {
    sessionId: string;
    status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
    effectiveStartAt: string;
    meetUrl: string | null;
  } | null;
}

export default function TeacherPortalPage() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [batches, setBatches] = useState<TeacherBatch[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch('/api/teacher/batches');
      if (res.ok) {
        const data = await res.json();
        setBatches(data.batches ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
    const id = setInterval(() => {
      if (document.visibilityState !== 'hidden') void loadBatches();
    }, 25_000);
    return () => clearInterval(id);
  }, [loadBatches]);

  const handleStartExtra = async (batchId: string) => {
    const res = await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start_extra', batchId, durationMinutes: 60 }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || t.common.errorGeneric);
      return;
    }
    toast.success('Class started!');
    if (data.session?.meetUrl) {
      window.open(data.session.meetUrl, '_blank', 'noopener,noreferrer');
    }
    void loadBatches();
  };

  const handleEndSession = async (sessionId: string) => {
    const res = await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'end_now', sessionId }),
    });
    if (res.ok) {
      toast.success('Class ended and Meet link locked.');
      void loadBatches();
    }
  };

  const handleCancelSession = async (sessionId: string) => {
    const res = await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'cancel',
        sessionId,
        reason: 'Cancelled by teacher',
        announcementText: "Today's class has been cancelled. Stay tuned for the next schedule.",
      }),
    });
    if (res.ok) {
      toast.success('Class cancelled.');
      void loadBatches();
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  const liveBatches = batches.filter(
    (b) => b.liveSession && (b.liveSession.status === 'live' || b.liveSession.status === 'starting')
  );
  const totalStudents = batches.reduce((sum, b) => sum + b.studentCount, 0);

  return (
    <div className="space-y-6">
      {/* Calm Sky-Blue Welcome Banner */}
      <div
        className="rounded-3xl p-6 sm:p-7"
        style={{
          background: 'var(--tp-teacher-banner)',
          boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)',
        }}
      >
        <h2 className="text-xl font-extrabold tracking-tight text-[var(--tp-ink)] sm:text-2xl">
          {locale === 'bn'
            ? `স্বাগতম, ${user?.name || 'শিক্ষক'}!`
            : `Welcome back, ${user?.name || 'Teacher'}!`}
        </h2>
        <p className="mt-1 text-sm text-[var(--tp-ink-muted)]">
          {locale === 'bn'
            ? 'আপনার অ্যাসাইন করা ব্যাচ, লাইভ ক্লাস, হাজিরা ও রিসোর্স এক জায়গা থেকেই পরিচালনা করুন।'
            : 'Join live classes, take attendance, and share resources with your assigned batches.'}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="tp-surface-card rounded-3xl p-5 ring-1 ring-sky-500/20">
          <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-course-accent)]">
            {batches.length}
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--tp-ink-muted)]">Assigned Batches</p>
        </div>
        <div className="tp-surface-card rounded-3xl p-5 ring-1 ring-emerald-500/20">
          <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-live-accent)]">
            {liveBatches.length}
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--tp-ink-muted)]">Live / Starting Now</p>
        </div>
        <div className="tp-surface-card rounded-3xl p-5 ring-1 ring-purple-500/20">
          <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-student-accent)]">
            {totalStudents}
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--tp-ink-muted)]">Students (Names Only)</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2.5">
        <Link href="/teacher/resources">
          <Button variant="outline" className="rounded-full font-semibold">
            <FolderOpen className="mr-1.5 h-4 w-4 text-[var(--tp-resource-accent)]" />
            Manage Resources
          </Button>
        </Link>
        <Link href="/teacher/announcements">
          <Button variant="outline" className="rounded-full font-semibold">
            <Bell className="mr-1.5 h-4 w-4 text-[var(--tp-live-accent)]" />
            Post Announcement
          </Button>
        </Link>
      </div>

      {/* Assigned Batch Cards */}
      {batches.length === 0 ? (
        <div className="tp-surface-card rounded-3xl p-10 text-center text-sm text-[var(--tp-ink-muted)]">
          No batches assigned yet. Ask an admin to assign your courses/batches.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {batches.map((b) => {
            const live = b.liveSession;
            const isLive = live && (live.status === 'live' || live.status === 'starting');
            return (
              <div
                key={b.id}
                className={cn(
                  'tp-surface-card flex flex-col gap-4 overflow-hidden rounded-3xl',
                  isLive && 'tp-classroom-live ring-2 ring-[var(--tp-live-accent)]'
                )}
              >
                <div className={cn('h-1.5 w-full', isLive ? 'bg-[var(--tp-live-accent)]' : 'bg-[var(--tp-course-accent)]')} />
                <div className="flex flex-1 flex-col gap-4 px-5 pb-5">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="course" className="tabular-nums">
                      <Users className="mr-1 h-3 w-3" /> {b.studentCount} students
                    </Badge>
                    {isLive && live && (
                      <LiveClassBadge status={live.status} effectiveStartAt={live.effectiveStartAt} />
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">{b.name}</h3>
                    <p className="text-xs font-medium text-[var(--tp-ink-muted)]">
                      {locale === 'bn' && b.courseNameBn ? b.courseNameBn : b.courseName}
                    </p>
                    <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">
                      {b.timingDisplay || 'Schedule set by admin'}
                    </p>
                  </div>

                  <div className="mt-auto space-y-2">
                    {isLive && live?.meetUrl ? (
                      <div className="flex gap-2">
                        <a href={live.meetUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
                          <Button size="sm" className="w-full rounded-full bg-[var(--tp-live-accent)] font-bold text-white shadow-none">
                            <Video className="mr-1.5 h-3.5 w-3.5" /> Join Meet
                          </Button>
                        </a>
                        <Button size="sm" variant="destructive" className="rounded-full" onClick={() => handleEndSession(live.sessionId)}>
                          <Square className="mr-1 h-3 w-3" /> End
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="flex-1 rounded-full bg-sky-500 font-bold text-white hover:bg-sky-600 shadow-none"
                          onClick={() => handleStartExtra(b.id)}
                        >
                          <Play className="mr-1.5 h-3.5 w-3.5" /> Start Class
                        </Button>
                        {live && live.status === 'scheduled' && (
                          <Button size="sm" variant="outline" className="rounded-full" onClick={() => handleCancelSession(live.sessionId)}>
                            <XCircle className="mr-1 h-3.5 w-3.5" /> Cancel
                          </Button>
                        )}
                      </div>
                    )}

                    <Link href={`/teacher/batches/${b.id}`} className="block">
                      <Button variant="outline" size="sm" className="w-full rounded-full font-semibold">
                        Attendance &amp; Roster <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    </Link>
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
