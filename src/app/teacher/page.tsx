'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckSquare,
  Play,
  Square,
  Upload,
  Users,
  Video,
  XCircle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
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

interface AttendanceState {
  sessions: Array<{ id: string; sessionDate: string; status: string }>;
  students: Array<{ enrollmentId: string; studentId: string; studentName: string }>;
  records: Array<{ sessionId: string; studentId: string; status: string; firstJoinedAt: string | null }>;
}

export default function TeacherPortalPage() {
  const { t, locale } = useI18n();
  const [batches, setBatches] = useState<TeacherBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState<AttendanceState | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, 'present' | 'late' | 'absent' | 'excused'>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);

  // Resource form (R2 direct upload or external YouTube/Drive link)
  const [resTitle, setResTitle] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resLink, setResLink] = useState('');
  const [resMediaType, setResMediaType] = useState<'audio' | 'video' | 'pdf' | 'image' | 'external_link'>('audio');
  const [resAllowDownload, setResAllowDownload] = useState(false);
  const [resFile, setResFile] = useState<File | null>(null);
  const [uploadingRes, setUploadingRes] = useState(false);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch('/api/teacher/batches');
      if (res.ok) {
        const data = await res.json();
        const list: TeacherBatch[] = data.batches ?? [];
        setBatches(list);
        if (!selectedBatchId && list[0]) setSelectedBatchId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedBatchId]);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const loadAttendance = useCallback(async (batchId: string) => {
    if (!batchId) return;
    const res = await fetch(`/api/attendance?batchId=${batchId}`);
    if (res.ok) {
      const data: AttendanceState = await res.json();
      setAttendance(data);
      const firstSession = data.sessions[0]?.id || '';
      setSelectedSessionId(firstSession);
      const map: Record<string, 'present' | 'late' | 'absent' | 'excused'> = {};
      for (const s of data.students) {
        const found = data.records.find(
          (r) => r.sessionId === firstSession && r.studentId === s.studentId
        );
        map[s.studentId] = (found?.status as 'present' | 'late' | 'absent' | 'excused') || 'absent';
      }
      setDraftStatuses(map);
    }
  }, []);

  useEffect(() => {
    if (selectedBatchId) void loadAttendance(selectedBatchId);
  }, [selectedBatchId, loadAttendance]);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId);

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
    if (!res.ok) {
      toast.error(t.common.errorGeneric);
      return;
    }
    toast.success('Class ended and Meet link locked.');
    void loadBatches();
  };

  const handleCancelSession = async (sessionId: string) => {
    const res = await fetch('/api/classroom/sessions/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'cancel',
        sessionId,
        reason: 'Cancelled by teacher',
        announcementText: 'Today’s class has been cancelled. Stay tuned for the next schedule.',
      }),
    });
    if (!res.ok) {
      toast.error(t.common.errorGeneric);
      return;
    }
    toast.success('Class cancelled.');
    void loadBatches();
  };

  const handleSaveAttendance = async () => {
    if (!selectedSessionId || !attendance) return;
    setSavingAtt(true);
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
      if (!res.ok) {
        toast.error(t.common.errorGeneric);
        return;
      }
      toast.success('Attendance saved.');
      if (selectedBatchId) void loadAttendance(selectedBatchId);
    } finally {
      setSavingAtt(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch || !annTitle.trim() || !annBody.trim()) return;
    setPostingAnn(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: selectedBatch.courseId,
          batchId: selectedBatch.id,
          title: annTitle.trim(),
          body: annBody.trim(),
        }),
      });
      if (!res.ok) {
        toast.error(t.common.errorGeneric);
        return;
      }
      toast.success('Announcement posted.');
      setAnnTitle('');
      setAnnBody('');
    } finally {
      setPostingAnn(false);
    }
  };

  const handlePublishResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch || !resTitle.trim()) return;
    setUploadingRes(true);
    try {
      const attachments: Array<Record<string, unknown>> = [];

      if (resFile) {
        const preRes = await fetch('/api/resources/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: resFile.name,
            contentType: resFile.type || 'application/octet-stream',
            folder: 'resources',
          }),
        });
        const preData = await preRes.json();
        if (!preRes.ok) {
          toast.error(preData.error || 'Could not prepare upload.');
          return;
        }
        const putRes = await fetch(preData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': resFile.type || 'application/octet-stream' },
          body: resFile,
        });
        if (!putRes.ok) {
          toast.error('File upload to R2 failed.');
          return;
        }
        attachments.push({
          mediaType: resMediaType,
          fileName: resFile.name,
          mimeType: resFile.type,
          fileSizeBytes: resFile.size,
          r2Key: preData.key,
        });
      } else if (resLink.trim()) {
        attachments.push({
          mediaType: resMediaType,
          fileName: resTitle.trim(),
          externalUrl: resLink.trim(),
        });
      } else {
        toast.error('Attach a file or provide an unlisted YouTube / Drive URL.');
        return;
      }

      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: selectedBatch.courseId,
          title: resTitle.trim(),
          description: resDesc.trim(),
          allowDownload: resAllowDownload,
          enrollmentScopeMode: 'dynamic_all',
          targetType: 'batch',
          batchIds: [selectedBatch.id],
          attachments,
        }),
      });
      if (!res.ok) {
        toast.error(t.common.errorGeneric);
        return;
      }
      toast.success('Resource published to batch!');
      setResTitle('');
      setResDesc('');
      setResLink('');
      setResFile(null);
    } finally {
      setUploadingRes(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{t.teacher.dashboardTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.teacher.myBatches}</p>
      </div>

      {/* Batch Cards with Live Controls */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {batches.map((b) => {
          const live = b.liveSession;
          const isLive = live && (live.status === 'live' || live.status === 'starting');
          return (
            <Card
              key={b.id}
              onClick={() => setSelectedBatchId(b.id)}
              className={cn(
                'cursor-pointer transition-all',
                selectedBatchId === b.id && 'ring-2 ring-primary',
                isLive && 'classroom-card-live border-[color:var(--domain-live-border)]'
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="course">{b.studentCount} students</Badge>
                  {isLive && live && (
                    <LiveClassBadge status={live.status} effectiveStartAt={live.effectiveStartAt} />
                  )}
                </div>
                <CardTitle className="text-lg">
                  {locale === 'bn' && b.courseNameBn ? b.courseNameBn : b.courseName} — {b.name}
                </CardTitle>
                <CardDescription>{b.timingDisplay}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {isLive && live?.meetUrl ? (
                  <>
                    <a href={live.meetUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
                      <Button size="sm" className="w-full bg-[color:var(--domain-live)] text-white">
                        <Video className="mr-1.5 h-3.5 w-3.5" /> Join Meet
                      </Button>
                    </a>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleEndSession(live.sessionId);
                      }}
                    >
                      <Square className="mr-1 h-3 w-3" /> {t.teacher.endClass}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleStartExtra(b.id);
                      }}
                    >
                      <Play className="mr-1.5 h-3.5 w-3.5" /> {t.teacher.startClass}
                    </Button>
                    {live && live.status === 'scheduled' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCancelSession(live.sessionId);
                        }}
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" /> {t.teacher.cancelClass}
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {selectedBatch && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Attendance Sheet (Decision 7A: Student names ONLY) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckSquare className="h-5 w-5 text-emerald-600" />
                {t.teacher.attendanceSheet} — {selectedBatch.name}
              </CardTitle>
              <CardDescription>
                <Users className="mr-1 inline h-3.5 w-3.5" />
                Student names & attendance only
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {attendance && attendance.sessions.length > 0 ? (
                <>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => {
                      const nextSid = e.target.value;
                      setSelectedSessionId(nextSid);
                      const map: Record<string, 'present' | 'late' | 'absent' | 'excused'> = {};
                      for (const s of attendance.students) {
                        const found = attendance.records.find(
                          (r) => r.sessionId === nextSid && r.studentId === s.studentId
                        );
                        map[s.studentId] =
                          (found?.status as 'present' | 'late' | 'absent' | 'excused') || 'absent';
                      }
                      setDraftStatuses(map);
                    }}
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    {attendance.sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.sessionDate} ({s.status})
                      </option>
                    ))}
                  </select>

                  <div className="space-y-2">
                    {attendance.students.map((st) => (
                      <div
                        key={st.studentId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
                      >
                        <span className="font-medium">{st.studentName}</span>
                        <select
                          value={draftStatuses[st.studentId] || 'absent'}
                          onChange={(e) =>
                            setDraftStatuses((prev) => ({
                              ...prev,
                              [st.studentId]: e.target.value as
                                | 'present'
                                | 'late'
                                | 'absent'
                                | 'excused',
                            }))
                          }
                          className="rounded-lg border border-input bg-background px-2 py-1 text-xs"
                        >
                          <option value="present">{t.teacher.present}</option>
                          <option value="late">{t.teacher.late}</option>
                          <option value="absent">{t.teacher.absent}</option>
                          <option value="excused">{t.teacher.excused}</option>
                        </select>
                      </div>
                    ))}
                  </div>

                  <Button onClick={handleSaveAttendance} disabled={savingAtt} className="w-full">
                    {savingAtt && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t.teacher.saveAttendance}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No class sessions recorded yet.</p>
              )}
            </CardContent>
          </Card>

          {/* Right Column: Announcement + Upload Resource */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Bell className="h-5 w-5 text-primary" />
                  {t.teacher.postAnnouncement}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePostAnnouncement} className="space-y-3">
                  <Input
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title"
                    required
                  />
                  <Textarea
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Write notice for this batch..."
                    required
                  />
                  <Button type="submit" disabled={postingAnn}>
                    {postingAnn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t.teacher.postAnnouncement}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Upload className="h-5 w-5 text-[color:var(--domain-resource)]" />
                  {t.teacher.uploadResource}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePublishResource} className="space-y-3">
                  <Input
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Resource title (e.g., Poem Recitation Audio)"
                    required
                  />
                  <Input
                    value={resDesc}
                    onChange={(e) => setResDesc(e.target.value)}
                    placeholder="Short description (optional)"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={resMediaType}
                      onChange={(e) =>
                        setResMediaType(
                          e.target.value as 'audio' | 'video' | 'pdf' | 'image' | 'external_link'
                        )
                      }
                      className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <option value="audio">Audio</option>
                      <option value="video">Video</option>
                      <option value="pdf">PDF</option>
                      <option value="image">Image</option>
                      <option value="external_link">External Link</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Switch checked={resAllowDownload} onCheckedChange={setResAllowDownload} />
                      Allow Download
                    </label>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Upload file (Cloudflare R2)</Label>
                    <Input
                      type="file"
                      onChange={(e) => setResFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Or Unlisted YouTube / Google Drive URL</Label>
                    <Input
                      value={resLink}
                      onChange={(e) => setResLink(e.target.value)}
                      placeholder="https://youtu.be/..."
                    />
                  </div>
                  <Button type="submit" disabled={uploadingRes}>
                    {uploadingRes && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Publish Resource
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
