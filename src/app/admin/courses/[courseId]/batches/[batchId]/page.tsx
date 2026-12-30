'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowLeftRight,
  DollarSign,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  Search,
  Settings,
  Trash2,
  Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';
import { CardSkeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface BatchDetailData {
  batch: {
    id: string;
    name: string;
    timingDisplay: string;
    whatsappGroupLink: string | null;
    fallbackClassLink: string | null;
    tuitionFeeOverride: string | null;
    allowanceDaysOverride: number | null;
    isVisible: boolean;
  };
  course: {
    id: string;
    name: string;
    tuitionFee: string;
    allowanceDays: number;
  };
  schedules: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  siblingBatches: Array<{ id: string; name: string; timingDisplay: string }>;
  teachers: Array<{ id: string; teacherName: string; teacherPhone: string }>;
  roster: Array<{
    enrollmentId: string;
    studentId: string;
    studentName: string;
    age: number | null;
    parentName: string;
    parentPhone: string;
    effectiveFee: string;
    feeSource: 'course' | 'batch' | 'individual';
    tuitionFeeOverride: string | null;
    accessEndsAt: string;
    isActive: boolean;
    enrolledAt: string;
  }>;
}

export default function AdminBatchDetailPage() {
  const { batchId } = useParams<{ courseId: string; batchId: string }>();
  const [data, setData] = useState<BatchDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  // Settings Modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sForm, setSForm] = useState({
    name: '',
    timingDisplay: '',
    whatsappGroupLink: '',
    fallbackClassLink: '',
    useCourseFee: true,
    tuitionFeeOverride: '',
    allowanceDaysOverride: '',
    isVisible: true,
  });
  const [schedDraft, setSchedDraft] = useState<Array<{ dayOfWeek: number; startTime: string; endTime: string }>>([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<FeedbackState | null>(null);

  // Edit Student Fee Modal
  const [feeTarget, setFeeTarget] = useState<BatchDetailData['roster'][0] | null>(null);
  const [useDefaultFee, setUseDefaultFee] = useState(true);
  const [customFeeVal, setCustomFeeVal] = useState('');

  // Transfer Modal
  const [transferTarget, setTransferTarget] = useState<BatchDetailData['roster'][0] | null>(null);
  const [transferBatchId, setTransferBatchId] = useState('');
  const [preserveFee, setPreserveFee] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/batches/${batchId}`);
      if (res.ok) {
        const d: BatchDetailData = await res.json();
        setData(d);
        setSForm({
          name: d.batch.name,
          timingDisplay: d.batch.timingDisplay,
          whatsappGroupLink: d.batch.whatsappGroupLink || '',
          fallbackClassLink: d.batch.fallbackClassLink || '',
          useCourseFee: d.batch.tuitionFeeOverride === null,
          tuitionFeeOverride: d.batch.tuitionFeeOverride ? String(Number(d.batch.tuitionFeeOverride)) : '',
          allowanceDaysOverride: d.batch.allowanceDaysOverride ? String(d.batch.allowanceDaysOverride) : '',
          isVisible: d.batch.isVisible,
        });
        setSchedDraft(d.schedules.map((s) => ({ dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime })));
      }
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);
    if (!sForm.name.trim()) {
      setSettingsFeedback({ type: 'error', message: 'Batch name is required.' });
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/batches/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: sForm.name,
          timingDisplay: sForm.timingDisplay,
          whatsappGroupLink: sForm.whatsappGroupLink,
          fallbackClassLink: sForm.fallbackClassLink,
          tuitionFeeOverride: sForm.useCourseFee ? null : Number(sForm.tuitionFeeOverride || 0),
          allowanceDaysOverride: sForm.allowanceDaysOverride ? Number(sForm.allowanceDaysOverride) : null,
          isVisible: sForm.isVisible,
          schedules: schedDraft,
        }),
      });
      if (res.ok) {
        setSettingsOpen(false);
        setSettingsFeedback(null);
        void load();
      } else {
        const d = await res.json().catch(() => ({}));
        setSettingsFeedback({ type: 'error', message: d.error || 'Could not save batch settings.' });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveFee = async () => {
    if (!feeTarget) return;
    const res = await fetch(`/api/enrollments/${feeTarget.enrollmentId}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_fee',
        tuitionFeeOverride: useDefaultFee ? null : Number(customFeeVal || 0),
      }),
    });
    if (res.ok) {
      toast.success('Tuition fee updated.');
      setFeeTarget(null);
      void load();
    } else {
      toast.error('Failed to update fee.');
    }
  };

  const handleTransfer = async () => {
    if (!transferTarget || !transferBatchId) return;
    const res = await fetch(`/api/enrollments/${transferTarget.enrollmentId}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'transfer_batch',
        targetBatchId: transferBatchId,
        preserveOriginalTuitionFee: preserveFee,
      }),
    });
    if (res.ok) {
      toast.success('Student transferred (previous tuition fee preserved).');
      setTransferTarget(null);
      void load();
    } else {
      toast.error('Failed to transfer student.');
    }
  };

  if (loading) return <CardSkeleton />;
  if (!data) {
    return <div className="tp-surface-card rounded-3xl p-8 text-center">Batch not found.</div>;
  }

  const effectiveBatchFee = data.batch.tuitionFeeOverride ?? data.course.tuitionFee;
  const filteredRoster = data.roster.filter((r) => {
    if (!q.trim()) return true;
    return `${r.studentName} ${r.parentName} ${r.parentPhone}`.toLowerCase().includes(q.trim().toLowerCase());
  });

  return (
    <div className="space-y-6">
      <Link
        href="/admin/courses"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Courses
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)]">{data.batch.name}</h2>
            <Badge variant={data.batch.isVisible ? 'live' : 'warning'}>
              {data.batch.isVisible ? (
                <><Unlock className="mr-1 h-3 w-3" /> Open</>
              ) : (
                <><Lock className="mr-1 h-3 w-3" /> Closed</>
              )}
            </Badge>
          </div>
          <p className="text-sm text-[var(--tp-ink-muted)]">{data.course.name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.batch.whatsappGroupLink && (
            <a href={data.batch.whatsappGroupLink} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" className="rounded-full text-emerald-700 dark:text-emerald-300">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Group
              </Button>
            </a>
          )}
          <Button size="sm" className="rounded-full font-bold" onClick={() => setSettingsOpen(true)}>
            <Settings className="mr-1.5 h-3.5 w-3.5" /> Settings
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="tp-surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--tp-ink-muted)]">Timing</p>
          <p className="mt-1 font-extrabold text-[var(--tp-ink)]">{data.batch.timingDisplay || '—'}</p>
        </div>
        <div className="tp-surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--tp-ink-muted)]">Students</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-[var(--tp-ink)]">{data.roster.length}</p>
        </div>
        <div className="tp-surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--tp-ink-muted)]">Tuition Fee</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-[var(--tp-ink)]">
            ৳{Number(effectiveBatchFee).toLocaleString()}
          </p>
        </div>
        <div className="tp-surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--tp-ink-muted)]">Schedule Slots</p>
          <p className="mt-1 text-xs font-semibold text-[var(--tp-ink)]">
            {data.schedules.length > 0
              ? data.schedules.map((s) => `${DAYS[s.dayOfWeek]} ${s.startTime}`).join(', ')
              : 'Not configured'}
          </p>
        </div>
      </div>

      {/* Roster Table */}
      <div className="tp-surface-card overflow-hidden rounded-3xl">
        <div className="border-b border-slate-200/70 p-4 dark:border-slate-800/80">
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search students or parents..."
              className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)]">
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Parent</th>
                <th className="px-5 py-3">Fee</th>
                <th className="px-5 py-3">Access Ends</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-xs text-[var(--tp-ink-muted)]">
                    No students enrolled in this batch.
                  </td>
                </tr>
              ) : (
                filteredRoster.map((r) => (
                  <tr key={r.enrollmentId} className="hover:bg-[var(--tp-surface-subtle)]/50">
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/students/${r.studentId}`}
                        className="font-bold text-[var(--tp-ink)] hover:text-[var(--tp-cta)]"
                      >
                        {r.studentName}
                      </Link>
                      {r.age !== null && (
                        <p className="text-xs text-[var(--tp-ink-muted)]">{r.age} years old</p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-[var(--tp-ink)]">{r.parentName}</p>
                      <p className="text-xs text-[var(--tp-ink-muted)]">{r.parentPhone}</p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold tabular-nums">
                          ৳{Number(r.effectiveFee).toLocaleString()}
                        </span>
                        <Badge
                          variant={
                            r.feeSource === 'individual'
                              ? 'warning'
                              : r.feeSource === 'batch'
                                ? 'secondary'
                                : 'course'
                          }
                          className="text-[10px] capitalize"
                        >
                          {r.feeSource}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-[var(--tp-ink-muted)]">
                      {new Date(r.accessEndsAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-full text-xs"
                          onClick={() => {
                            setFeeTarget(r);
                            setUseDefaultFee(r.tuitionFeeOverride === null);
                            setCustomFeeVal(
                              r.tuitionFeeOverride ? String(Number(r.tuitionFeeOverride)) : ''
                            );
                          }}
                        >
                          <DollarSign className="mr-1 h-3 w-3" /> Fee
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-full text-xs"
                          onClick={() => {
                            setTransferTarget(r);
                            setTransferBatchId(data.siblingBatches[0]?.id || '');
                            setPreserveFee(true);
                          }}
                        >
                          <ArrowLeftRight className="mr-1 h-3 w-3" /> Transfer
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Settings + Weekly Schedule Modal */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Batch Settings & Weekly Schedule</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={handleSaveSettings} className="space-y-3.5">
            <InlineFeedback status={settingsFeedback} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Batch Name *</Label>
                <Input value={sForm.name} onChange={(e) => setSForm({ ...sForm, name: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label>Timing Display</Label>
                <Input value={sForm.timingDisplay} onChange={(e) => setSForm({ ...sForm, timingDisplay: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>WhatsApp Group Link</Label>
              <Input value={sForm.whatsappGroupLink} onChange={(e) => setSForm({ ...sForm, whatsappGroupLink: e.target.value })} placeholder="https://chat.whatsapp.com/..." />
            </div>
            <div className="space-y-1">
              <Label>Fallback Class Link (Optional)</Label>
              <Input value={sForm.fallbackClassLink} onChange={(e) => setSForm({ ...sForm, fallbackClassLink: e.target.value })} placeholder="https://meet.google.com/..." />
            </div>
            <label className="flex items-center justify-between text-xs font-semibold">
              <span>Use course-level tuition fee</span>
              <Switch checked={sForm.useCourseFee} onCheckedChange={(v) => setSForm({ ...sForm, useCourseFee: v })} />
            </label>
            {!sForm.useCourseFee && (
              <div className="space-y-1">
                <Label>Batch Tuition Fee (৳)</Label>
                <Input type="number" value={sForm.tuitionFeeOverride} onChange={(e) => setSForm({ ...sForm, tuitionFeeOverride: e.target.value })} />
              </div>
            )}
            <label className="flex items-center justify-between text-xs font-semibold">
              <span>Open for enrollment</span>
              <Switch checked={sForm.isVisible} onCheckedChange={(v) => setSForm({ ...sForm, isVisible: v })} />
            </label>

            {/* Weekly Schedule Slots */}
            <div className="space-y-2 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold">Auto Google Meet Weekly Schedule (BST)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-full text-xs"
                  onClick={() => setSchedDraft([...schedDraft, { dayOfWeek: 0, startTime: '17:00', endTime: '18:00' }])}
                >
                  <Plus className="mr-1 h-3 w-3" /> Slot
                </Button>
              </div>
              {schedDraft.map((slot, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <CustomSelect
                    size="sm"
                    className="w-24 shrink-0"
                    value={String(slot.dayOfWeek)}
                    onChange={(val) => {
                      const next = [...schedDraft];
                      next[idx].dayOfWeek = Number(val);
                      setSchedDraft(next);
                    }}
                    options={DAYS.map((d, di) => ({ value: String(di), label: d }))}
                  />
                  <Input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => {
                      const next = [...schedDraft];
                      next[idx].startTime = e.target.value;
                      setSchedDraft(next);
                    }}
                    className="h-9 text-xs"
                  />
                  <Input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => {
                      const next = [...schedDraft];
                      next[idx].endTime = e.target.value;
                      setSchedDraft(next);
                    }}
                    className="h-9 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setSchedDraft(schedDraft.filter((_, i) => i !== idx))}
                    className="text-red-500 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savingSettings} className="rounded-full font-bold">
                {savingSettings && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Individual Fee Modal */}
      <Dialog open={Boolean(feeTarget)} onOpenChange={(o) => !o && setFeeTarget(null)}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Edit Tuition Fee — {feeTarget?.studentName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="flex items-center justify-between text-sm font-medium">
              <span>Use batch/course default fee</span>
              <Switch checked={useDefaultFee} onCheckedChange={setUseDefaultFee} />
            </label>
            {!useDefaultFee && (
              <div className="space-y-1">
                <Label>Individual Fee (৳)</Label>
                <Input type="number" value={customFeeVal} onChange={(e) => setCustomFeeVal(e.target.value)} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeeTarget(null)}>Cancel</Button>
            <Button onClick={handleSaveFee} className="rounded-full font-bold">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Batch Modal */}
      <Dialog open={Boolean(transferTarget)} onOpenChange={(o) => !o && setTransferTarget(null)}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Transfer {transferTarget?.studentName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Target Batch</Label>
              <CustomSelect
                value={transferBatchId}
                onChange={setTransferBatchId}
                placeholder="Select target batch..."
                options={data.siblingBatches.map((b) => ({
                  value: b.id,
                  label: b.name,
                  description: b.timingDisplay,
                }))}
              />
            </div>
            <label className="flex items-center justify-between text-xs font-semibold rounded-xl bg-[var(--tp-surface-subtle)] p-3">
              <span>Preserve student&apos;s current tuition fee (৳{transferTarget ? Number(transferTarget.effectiveFee).toLocaleString() : ''})</span>
              <Switch checked={preserveFee} onCheckedChange={setPreserveFee} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button onClick={handleTransfer} disabled={!transferBatchId} className="rounded-full font-bold">
              Confirm Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
