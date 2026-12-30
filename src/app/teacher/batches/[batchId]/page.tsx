'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckSquare,
  Loader2,
  Play,
  Square,
  Users,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { CardSkeleton } from '@/components/ui/skeleton';

interface TeacherBatch {
  id: string;
  name: string;
  courseName: string;
  timingDisplay: string;
  studentCount: number;
  liveSession: {
    sessionId: string;
    status: string;
    meetUrl: string | null;
  } | null;
}

interface AttendanceState {
  sessions: Array<{ id: string; sessionDate: string; status: string }>;
  students: Array<{ enrollmentId: string; studentId: string; studentName: string }>;
  records: Array<{ sessionId: string; studentId: string; status: string; firstJoinedAt: string | null }>;
}

export default function TeacherBatchDetailPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const { t } = useI18n();
  const [batch, setBatch] = useState<TeacherBatch | null>(null);
  const [attendance, setAttendance] = useState<AttendanceState | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, 'present' | 'late' | 'absent' | 'excused'>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const load = useCallback(async () => {
    try {
      const [bRes, aRes] = await Promise.all([
        fetch('/api/teacher/batches'),
        fetch(`/api/attendance?batchId=${batchId}`),
      ]);
      if (bRes.ok) {
        const bd = await bRes.json();
        const found = (bd.batches ?? []).find((x: TeacherBatch) => x.id === batchId) || null;
        setBatch(found);
      }
      if (aRes.ok) {
        const ad: AttendanceState = await aRes.json();
        setAttendance(ad);
        const sid = ad.sessions[0]?.id || '';
        setSelectedSessionId(sid);
        const map: Record<string, 'present' | 'late' | 'absent' | 'excused'> = {};
        for (const s of ad.students) {
          const found = ad.records.find((r) => r.sessionId === sid && r.studentId === s.studentId);
          map[s.studentId] = (found?.status as 'present' | 'late' | 'absent' | 'excused') || 'absent';
        }
        setDraftStatuses(map);
      }
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!selectedSessionId || !attendance) return;
    setFeedback(null);
    setSaving(true);
    try {
      const records = attendance.students.map((s) => ({
        enrollmentId: s.enrollmentId,
        studentId: s.studentId,
        status: draftStatuses[s.studentId] || 'absent',
      }));
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: selectedSessionId, records }),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Attendance saved.' });
        void load();
      } else {
        setFeedback({ type: 'error', message: 'Could not save attendance.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const startExtra = async () => {
    const res = await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start_extra', batchId, durationMinutes: 60 }),
    });
    const d = await res.json();
    if (res.ok && d.session?.meetUrl) {
      window.open(d.session.meetUrl, '_blank', 'noopener,noreferrer');
      void load();
    }
  };

  const endNow = async (sessionId: string) => {
    await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'end_now', sessionId }),
    });
    toast.success('Class ended.');
    void load();
  };

  if (loading) return <CardSkeleton />;

  const isLive = batch?.liveSession && ['live', 'starting'].includes(batch.liveSession.status);

  return (
    <div className="space-y-6">
      <Link
        href="/teacher"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Batches
      </Link>

      {batch && (
        <div className="tp-surface-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)]">{batch.name}</h2>
            <p className="text-sm text-[var(--tp-ink-muted)]">
              {batch.courseName} • {batch.timingDisplay}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isLive && batch.liveSession?.meetUrl ? (
              <>
                <a href={batch.liveSession.meetUrl} target="_blank" rel="noopener noreferrer">
                  <Button className="rounded-full bg-[var(--tp-live-accent)] text-white font-bold">
                    <Video className="mr-1.5 h-4 w-4" /> Join Meet
                  </Button>
                </a>
                <Button variant="destructive" className="rounded-full" onClick={() => endNow(batch.liveSession!.sessionId)}>
                  <Square className="mr-1 h-3.5 w-3.5" /> End Class
                </Button>
              </>
            ) : (
              <Button className="rounded-full bg-sky-500 text-white shadow-md shadow-sky-500/25 hover:bg-sky-600 font-bold" onClick={startExtra}>
                <Play className="mr-1.5 h-4 w-4" /> Start Extra Class
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Attendance Sheet (Student names ONLY) */}
      <div className="tp-surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[var(--tp-ink)]">
            <CheckSquare className="h-5 w-5 text-emerald-600" /> {t.teacher.attendanceSheet}
          </h3>
          <Badge variant="course">
            <Users className="mr-1 h-3 w-3" /> Student names only
          </Badge>
        </div>

        <InlineFeedback status={feedback} />
        {attendance && attendance.sessions.length > 0 ? (
          <>
            <CustomSelect
              className="max-w-xs"
              value={selectedSessionId}
              onChange={(sid) => {
                setSelectedSessionId(sid);
                const map: Record<string, 'present' | 'late' | 'absent' | 'excused'> = {};
                for (const s of attendance.students) {
                  const found = attendance.records.find((r) => r.sessionId === sid && r.studentId === s.studentId);
                  map[s.studentId] = (found?.status as 'present' | 'late' | 'absent' | 'excused') || 'absent';
                }
                setDraftStatuses(map);
              }}
              options={attendance.sessions.map((s) => ({
                value: s.id,
                label: `${s.sessionDate} (${s.status})`,
              }))}
            />

            <div className="space-y-2">
              {attendance.students.map((st) => {
                const rec = attendance.records.find(
                  (r) => r.sessionId === selectedSessionId && r.studentId === st.studentId
                );
                return (
                  <div
                    key={st.studentId}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-bold text-[var(--tp-ink)]">{st.studentName}</p>
                      {rec?.firstJoinedAt && (
                        <p className="text-[11px] text-emerald-600">
                          Auto-joined {new Date(rec.firstJoinedAt).toLocaleTimeString()}
                        </p>
                      )}
                    </div>
                    <CustomSelect
                      size="sm"
                      className="w-32 shrink-0"
                      value={draftStatuses[st.studentId] || 'absent'}
                      onChange={(val) =>
                        setDraftStatuses((prev) => ({
                          ...prev,
                          [st.studentId]: val as 'present' | 'late' | 'absent' | 'excused',
                        }))
                      }
                      options={[
                        { value: 'present', label: t.teacher.present },
                        { value: 'late', label: t.teacher.late },
                        { value: 'absent', label: t.teacher.absent },
                        { value: 'excused', label: t.teacher.excused },
                      ]}
                    />
                  </div>
                );
              })}
            </div>

            <Button onClick={handleSave} disabled={saving} className="rounded-full font-bold px-8">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t.teacher.saveAttendance}
            </Button>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-[var(--tp-ink-muted)]">
            No class sessions recorded for this batch yet.
          </p>
        )}
      </div>
    </div>
  );
}
