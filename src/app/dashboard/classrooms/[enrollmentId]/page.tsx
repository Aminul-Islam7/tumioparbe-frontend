'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FolderOpen,
  Lock,
  Pin,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { LiveClassBadge } from '@/components/classroom/live-class-badge';
import { MediaViewer, type ClassroomAttachment } from '@/components/classroom/media-viewer';
import { EmergencyAccessModal } from '@/components/dashboard/emergency-access-modal';
import { cn } from '@/lib/utils';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface ClassroomData {
  locked: boolean;
  enrollment: { id: string; accessEndsAt: string; pendingDeductionDays: number };
  student: { id: string; name: string };
  course: { id: string; name: string; nameBn: string | null };
  batch: {
    id: string;
    name: string;
    timingDisplay: string;
    whatsappGroupLink?: string | null;
  };
  schedules: Array<{ id: string; dayOfWeek: number; startTime: string; endTime: string }>;
  accessState: {
    hasAccess: boolean;
    paidActive: boolean;
    emergencyActive: boolean;
    remainingDays: number;
    remainingHours: number;
    canUseEmergency: boolean;
  };
  liveSession?: {
    sessionId: string;
    status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
    effectiveStartAt: string;
    meetUrl: string | null;
  } | null;
  announcements?: Array<{
    id: string;
    title: string;
    body: string;
    isPinned: boolean;
    createdAt: string;
    authorName?: string | null;
  }>;
  resources?: Array<{
    id: string;
    title: string;
    description: string | null;
    allowDownload: boolean;
    effectiveTimestamp: string;
    attachments: ClassroomAttachment[];
  }>;
  attendance?: Array<{
    id: string;
    status: string;
    firstJoinedAt: string | null;
    sessionDate: string;
  }>;
}

export default function ClassroomDetailPage() {
  const params = useParams<{ enrollmentId: string }>();
  const enrollmentId = params.enrollmentId;
  const { t, locale } = useI18n();

  const [data, setData] = useState<ClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const loadClassroom = useCallback(async () => {
    try {
      const res = await fetch(`/api/classroom/${enrollmentId}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [enrollmentId]);

  useEffect(() => {
    void loadClassroom();
  }, [loadClassroom]);

  // Poll live status every 20s when unlocked
  useEffect(() => {
    if (!data || data.locked) return;
    const batchId = data.batch.id;
    const id = setInterval(async () => {
      try {
        const res = await fetch(`/api/classroom/live-status?batchIds=${batchId}`);
        if (res.ok) {
          const json = await res.json();
          setData((prev) =>
            prev ? { ...prev, liveSession: json.sessions?.[batchId] ?? prev.liveSession } : prev
          );
        }
      } catch {
        // ignore transient poll error
      }
    }, 20_000);
    return () => clearInterval(id);
  }, [data?.locked, data?.batch.id]);

  const handleJoinClass = async () => {
    if (!data?.liveSession?.sessionId) return;
    setJoining(true);
    try {
      const res = await fetch(`/api/classroom/sessions/${data.liveSession.sessionId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enrollmentId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      if (json.meetUrl) {
        window.open(json.meetUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-8 space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-muted-foreground">{t.common.notFound}</p>
        <Link href="/dashboard" className="mt-4 inline-block">
          <Button variant="outline">{t.common.back}</Button>
        </Link>
      </div>
    );
  }

  const courseTitle = locale === 'bn' && data.course.nameBn ? data.course.nameBn : data.course.name;

  if (data.locked) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-12">
        <Card className="text-center shadow-lg">
          <CardHeader className="items-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Lock className="h-7 w-7" />
            </div>
            <CardTitle className="text-2xl">{t.classroom.lockedTitle}</CardTitle>
            <CardDescription>{t.classroom.lockedDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-muted/50 p-3 text-sm">
              <p className="font-bold">{courseTitle}</p>
              <p className="text-xs text-muted-foreground">
                {data.student.name} • {data.batch.name}
              </p>
            </div>
            <Link href={`/dashboard/enroll?renew=${enrollmentId}`} className="block">
              <Button className="w-full" size="lg">
                <CreditCard className="mr-2 h-4 w-4" /> {t.dashboard.makePayment}
              </Button>
            </Link>
            {data.accessState.canUseEmergency && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setEmergencyOpen(true)}
              >
                <Clock className="mr-2 h-4 w-4" /> {t.dashboard.emergencyAccessBtn}
              </Button>
            )}
          </CardContent>
        </Card>

        <EmergencyAccessModal
          enrollmentId={enrollmentId}
          open={emergencyOpen}
          onOpenChange={setEmergencyOpen}
          onActivated={() => void loadClassroom()}
        />
      </div>
    );
  }

  const live = data.liveSession;
  const canJoinLive =
    live && (live.status === 'live' || live.status === 'starting') && Boolean(live.meetUrl);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t.nav.dashboard}
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{courseTitle}</h1>
          <p className="text-sm text-muted-foreground">
            {data.student.name} • {data.batch.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.accessState.emergencyActive ? (
            <Badge variant="warning">
              {data.accessState.remainingHours}h ({t.dashboard.emergencyActiveBadge})
            </Badge>
          ) : (
            <Badge variant="success">
              {data.accessState.remainingDays} {t.common.daysLeft}
            </Badge>
          )}
          <Link href={`/dashboard/enroll?renew=${enrollmentId}`}>
            <Button variant="outline" size="sm">
              {t.dashboard.renewNow}
            </Button>
          </Link>
        </div>
      </div>

      {/* Live Class Banner */}
      <Card
        className={cn(
          'transition-all',
          canJoinLive && 'classroom-card-live border-[color:var(--domain-live-border)]'
        )}
      >
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              {live && (live.status === 'live' || live.status === 'starting') ? (
                <LiveClassBadge status={live.status} effectiveStartAt={live.effectiveStartAt} />
              ) : (
                <Badge variant="secondary">
                  <Calendar className="mr-1 h-3 w-3" /> {t.classroom.schedule}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {data.batch.timingDisplay ||
                data.schedules
                  .map((s) => `${DAY_NAMES[s.dayOfWeek]} ${s.startTime}–${s.endTime}`)
                  .join(' • ') ||
                'Check announcements for class times'}
            </p>
            {canJoinLive && (
              <p className="text-xs text-muted-foreground">{t.classroom.markAttendanceAuto}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data.batch.whatsappGroupLink && (
              <a href={data.batch.whatsappGroupLink} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  <ExternalLink className="mr-1.5 h-4 w-4" />
                  {t.classroom.openGroup}
                </Button>
              </a>
            )}
            {canJoinLive && (
              <Button
                className="bg-[color:var(--domain-live)] text-white hover:opacity-95"
                onClick={handleJoinClass}
                disabled={joining}
              >
                <Video className="mr-2 h-4 w-4" />
                {t.dashboard.joinLiveClass}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Resources Column (2/3) */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FolderOpen className="h-5 w-5 text-[color:var(--domain-resource)]" />
            {t.classroom.resources}
          </h2>

          {!data.resources || data.resources.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              {t.classroom.noResources}
            </Card>
          ) : (
            data.resources.map((res) => (
              <Card key={res.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{res.title}</CardTitle>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(res.effectiveTimestamp).toLocaleDateString()}
                    </span>
                  </div>
                  {res.description && <CardDescription>{res.description}</CardDescription>}
                </CardHeader>
                <CardContent className="space-y-3">
                  {res.attachments.map((att) => (
                    <MediaViewer
                      key={att.id}
                      attachment={att}
                      allowDownload={res.allowDownload}
                    />
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Right Sidebar: Announcements + Attendance */}
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Bell className="h-5 w-5 text-primary" />
              {t.classroom.announcements}
            </h2>
            {!data.announcements || data.announcements.length === 0 ? (
              <Card className="p-6 text-center text-xs text-muted-foreground">
                {t.classroom.noAnnouncements}
              </Card>
            ) : (
              data.announcements.map((a) => (
                <Card key={a.id}>
                  <CardContent className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm">{a.title}</p>
                      {a.isPinned && (
                        <Badge variant="warning" className="text-[10px]">
                          <Pin className="mr-0.5 h-2.5 w-2.5" /> {t.classroom.pinned}
                        </Badge>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-xs text-muted-foreground">{a.body}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {a.authorName ? (
                        <>
                          {locale === 'bn' ? 'পোস্ট করেছেন' : 'Posted by'}{' '}
                          <span className="font-semibold text-foreground">{a.authorName}</span> •{' '}
                        </>
                      ) : null}
                      {new Date(a.createdAt).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US', {
                        timeZone: 'Asia/Dhaka',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              {t.classroom.attendance}
            </h2>
            <Card>
              <CardContent className="p-4 space-y-2">
                {!data.attendance || data.attendance.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-3">
                    No attendance records yet.
                  </p>
                ) : (
                  data.attendance.map((att) => {
                    const dateLabel = (() => {
                      const d = new Date(`${att.sessionDate}T00:00:00+06:00`);
                      if (Number.isNaN(d.getTime())) return att.sessionDate;
                      return d.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
                        timeZone: 'Asia/Dhaka',
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      });
                    })();
                    const joinedLabel = att.firstJoinedAt
                      ? new Date(att.firstJoinedAt).toLocaleTimeString(
                          locale === 'bn' ? 'bn-BD' : 'en-US',
                          {
                            timeZone: 'Asia/Dhaka',
                            hour: 'numeric',
                            minute: '2-digit',
                          }
                        )
                      : null;

                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 text-xs border-b border-border/60 pb-2 last:border-0 last:pb-0"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{dateLabel}</p>
                          {joinedLabel && (
                            <p className="text-[11px] text-muted-foreground">
                              {locale === 'bn'
                                ? `যোগদান: ${joinedLabel}`
                                : `Joined at ${joinedLabel}`}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant={
                            att.status === 'present'
                              ? 'live'
                              : att.status === 'late'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {att.status}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}
