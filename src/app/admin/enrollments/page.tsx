'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  DollarSign,
  GraduationCap,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface EnrollmentRow {
  id: string;
  studentId: string;
  courseId: string;
  batchId: string;
  isActive: boolean;
  tuitionFeeOverride: string | null;
  student: { id: string; name: string };
  course: { id: string; name: string; tuitionFee?: string };
  batch: { id: string; name: string };
  accessEndsAt: string;
  pendingDeductionDays: number;
  annualFeePaidYear: number | null;
  annualFeeWaivedYear: number | null;
  enrolledAt: string;
  accessState: { hasAccess: boolean; remainingDays: number; emergencyActive: boolean };
  renewalPreview?: { subtotal: number; tuitionFee: number } | null;
}

export default function AdminEnrollmentsPage() {
  const [rows, setRows] = useState<EnrollmentRow[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'inactive'>('all');
  const [selected, setSelected] = useState<EnrollmentRow | null>(null);
  const [extDays, setExtDays] = useState('7');
  const [extDeduct, setExtDeduct] = useState(false);
  const [extNote, setExtNote] = useState('');
  const [feeInput, setFeeInput] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/enrollments?all=true');
    const data = await res.json();
    setRows(data.enrollments ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const extendDays = async (id: string, days: number, deductOnNextRenewal: boolean, note?: string) => {
    const res = await fetch(`/api/enrollments/${id}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'extend', days, deductOnNextRenewal, note }),
    });
    if (res.ok) {
      toast.success(`Extended by +${days} days.`);
      void load();
      setSelected(null);
    } else {
      toast.error('Failed to extend access.');
    }
  };

  const waiveAnnual = async (id: string) => {
    const res = await fetch(`/api/enrollments/${id}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'waive_annual_fee' }),
    });
    if (res.ok) {
      toast.success('Annual Platform & Session Fee waived for this year.');
      void load();
      setSelected(null);
    }
  };

  const updateFee = async (id: string, val: string) => {
    const parsed = val.trim() === '' ? null : Number(val);
    const res = await fetch(`/api/enrollments/${id}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_fee', tuitionFeeOverride: parsed }),
    });
    if (res.ok) {
      toast.success('Tuition fee updated.');
      void load();
      setSelected(null);
    }
  };

  const setActive = async (id: string, isActive: boolean) => {
    const res = await fetch(`/api/enrollments/${id}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_active', isActive }),
    });
    if (res.ok) {
      toast.success(isActive ? 'Enrollment reactivated.' : 'Enrollment deactivated.');
      void load();
      setSelected(null);
    }
  };

  const activeRows = rows.filter((r) => r.isActive && r.accessState.hasAccess);
  const expiredRows = rows.filter((r) => r.isActive && !r.accessState.hasAccess);
  const inactiveRows = rows.filter((r) => !r.isActive);
  const estMrr = activeRows.reduce(
    (sum, r) => sum + Number(r.tuitionFeeOverride ?? r.renewalPreview?.tuitionFee ?? 0),
    0
  );

  const filtered = rows.filter((r) => {
    if (statusFilter === 'active' && !(r.isActive && r.accessState.hasAccess)) return false;
    if (statusFilter === 'expired' && !(r.isActive && !r.accessState.hasAccess)) return false;
    if (statusFilter === 'inactive' && r.isActive) return false;
    if (q.trim()) {
      const hay = `${r.student.name} ${r.course.name} ${r.batch.name}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* KPIs matching old Enrollments screen */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="tp-surface-card rounded-3xl p-5">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]">
            <GraduationCap className="h-4 w-4" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">{rows.length}</p>
          <p className="text-xs text-[var(--tp-ink-muted)]">Total Enrollments</p>
        </div>
        <div className="tp-surface-card rounded-3xl p-5">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">{activeRows.length}</p>
          <p className="text-xs text-[var(--tp-ink-muted)]">Active Access</p>
        </div>
        <div className="tp-surface-card rounded-3xl p-5">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)]">
            <XCircle className="h-4 w-4" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">{expiredRows.length}</p>
          <p className="text-xs text-[var(--tp-ink-muted)]">Expired ({inactiveRows.length} inactive)</p>
        </div>
        <div className="tp-surface-card rounded-3xl p-5">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]">
            <TrendingUp className="h-4 w-4" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-cta)]">
            ৳{estMrr.toLocaleString()}
          </p>
          <p className="text-xs text-[var(--tp-ink-muted)]">Estimated MRR</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="tp-surface-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search student, course, or batch..."
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>
        <div className="flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] p-1">
          {(['all', 'active', 'expired', 'inactive'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold capitalize',
                statusFilter === s ? 'bg-[var(--tp-cta)] text-white' : 'text-[var(--tp-ink-muted)]'
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <Button variant="outline" size="icon" className="rounded-full" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Table */}
      <div className="tp-surface-card overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)]">
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Course / Batch</th>
                <th className="px-5 py-3.5">Access Ends</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--tp-surface-subtle)]/50">
                  <td className="px-5 py-3.5 font-bold text-[var(--tp-ink)]">{r.student.name}</td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[var(--tp-ink)]">{r.batch.name}</p>
                    <p className="text-xs text-[var(--tp-ink-muted)]">{r.course.name}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    <p className="text-[var(--tp-ink)]">{new Date(r.accessEndsAt).toLocaleDateString()}</p>
                    {r.pendingDeductionDays > 0 && (
                      <span className="text-amber-600 font-semibold">-{r.pendingDeductionDays}d pending</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge
                      variant={
                        !r.isActive ? 'secondary' : r.accessState.hasAccess ? 'live' : 'destructive'
                      }
                    >
                      {!r.isActive
                        ? 'Inactive'
                        : r.accessState.hasAccess
                          ? `${r.accessState.remainingDays}d left`
                          : 'Expired'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full text-xs"
                      onClick={() => {
                        setSelected(r);
                        setFeeInput(r.tuitionFeeOverride ? String(Number(r.tuitionFeeOverride)) : '');
                        setExtDays('7');
                        setExtDeduct(false);
                        setExtNote('');
                      }}
                    >
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enrollment Details Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent className="sm:max-w-lg rounded-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between gap-2">
                <span>Enrollment Details</span>
                <Badge variant={selected.isActive ? 'live' : 'secondary'}>
                  {selected.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-[var(--tp-surface-subtle)] p-4">
                <div>
                  <p className="font-bold text-[var(--tp-ink)]">{selected.student.name}</p>
                  <p className="text-xs text-[var(--tp-ink-muted)]">
                    {selected.course.name} • {selected.batch.name}
                  </p>
                </div>
                <Link href={`/admin/students/${selected.student.id}`}>
                  <Button size="sm" variant="outline" className="rounded-full text-xs">
                    View Profile
                  </Button>
                </Link>
              </div>

              {/* Extend Access */}
              <div className="rounded-2xl bg-[var(--tp-live-soft)] p-4 space-y-2.5">
                <Label className="text-xs font-bold flex items-center gap-1.5">
                  <CalendarPlus className="h-3.5 w-3.5" /> Extend Classroom Access
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    value={extDays}
                    onChange={(e) => setExtDays(e.target.value)}
                    className="w-24 bg-[var(--tp-surface)]"
                    placeholder="Days"
                  />
                  <Input
                    value={extNote}
                    onChange={(e) => setExtNote(e.target.value)}
                    className="flex-1 bg-[var(--tp-surface)]"
                    placeholder="Optional note..."
                  />
                </div>
                <label className="flex items-center justify-between text-xs font-medium">
                  <span>Auto-deduct these days on next paid renewal?</span>
                  <Switch checked={extDeduct} onCheckedChange={setExtDeduct} />
                </label>
                <Button
                  size="sm"
                  className="w-full rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() => extendDays(selected.id, Number(extDays) || 1, extDeduct, extNote)}
                >
                  Grant +{extDays} Days
                </Button>
              </div>

              {/* Update Individual Fee */}
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs font-bold flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5" /> Individual Fee Override (blank = default)
                  </Label>
                  <Input
                    type="number"
                    value={feeInput}
                    onChange={(e) => setFeeInput(e.target.value)}
                    placeholder="Leave empty for course/batch default"
                  />
                </div>
                <Button variant="secondary" onClick={() => updateFee(selected.id, feeInput)}>
                  Save Fee
                </Button>
              </div>
            </div>

            <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
              <Button size="sm" variant="outline" onClick={() => waiveAnnual(selected.id)}>
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Waive Annual Fee
              </Button>
              <Button
                size="sm"
                variant={selected.isActive ? 'destructive' : 'default'}
                onClick={() => setActive(selected.id, !selected.isActive)}
              >
                {selected.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
