'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';

interface CouponRow {
  id: string;
  code: string;
  scopeType: string;
  courseId: string | null;
  offerMessage: string | null;
  description: string | null;
  admissionFeeDiscount: string;
  tuitionFeeDiscount: string;
  firstCycleDiscount: string;
  annualFeeDiscount: string;
  expiresAt: string | null;
  isPublic: boolean;
  isActive: boolean;
}

interface CourseOption {
  id: string;
  name: string;
}

const EMPTY_FORM = {
  code: '',
  scopeType: 'all',
  courseId: '',
  offerMessage: '',
  description: '',
  admissionFeeDiscount: '0',
  tuitionFeeDiscount: '0',
  firstCycleDiscount: '0',
  annualFeeDiscount: '0',
  expiresAt: '',
  isPublic: true,
  isActive: true,
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CouponRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<FeedbackState | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    const [couponsRes, coursesRes] = await Promise.all([
      fetch('/api/coupons'),
      fetch('/api/courses?all=true'),
    ]);
    if (couponsRes.ok) {
      const d = await couponsRes.json();
      setCoupons(d.coupons ?? []);
    }
    if (coursesRes.ok) {
      const d = await coursesRes.json();
      setCourses((d.courses ?? []).map((c: CourseOption) => ({ id: c.id, name: c.name })));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const courseNameById = new Map(courses.map((c) => [c.id, c.name]));

  const openCreateModal = () => {
    setEditingId(null);
    setFormFeedback(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (c: CouponRow) => {
    setEditingId(c.id);
    setFormFeedback(null);
    setForm({
      code: c.code,
      scopeType: c.scopeType,
      courseId: c.courseId ?? '',
      offerMessage: c.offerMessage ?? '',
      description: c.description ?? '',
      admissionFeeDiscount: String(Number(c.admissionFeeDiscount || 0)),
      tuitionFeeDiscount: String(Number(c.tuitionFeeDiscount || 0)),
      firstCycleDiscount: String(Number(c.firstCycleDiscount || 0)),
      annualFeeDiscount: String(Number(c.annualFeeDiscount || 0)),
      expiresAt: c.expiresAt ? new Date(c.expiresAt).toISOString().slice(0, 10) : '',
      isPublic: c.isPublic,
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    if (!form.code.trim()) {
      setFormFeedback({ type: 'error', message: 'Coupon code is required.' });
      return;
    }
    if (form.scopeType === 'course' && !form.courseId) {
      setFormFeedback({ type: 'error', message: 'Please select a course for this coupon.' });
      return;
    }

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      code: form.code.trim().toUpperCase(),
      scopeType: form.scopeType,
      courseId: form.scopeType === 'course' ? form.courseId : null,
      offerMessage: form.offerMessage.trim(),
      description: form.description.trim(),
      admissionFeeDiscount: Number(form.admissionFeeDiscount || 0),
      tuitionFeeDiscount: Number(form.tuitionFeeDiscount || 0),
      firstCycleDiscount: Number(form.firstCycleDiscount || 0),
      annualFeeDiscount: Number(form.annualFeeDiscount || 0),
      expiresAt: form.expiresAt || null,
      isPublic: form.isPublic,
      isActive: form.isActive,
    };

    const res = await fetch('/api/coupons', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setModalOpen(false);
      setEditingId(null);
      setFormFeedback(null);
      void load();
    } else {
      const d = await res.json().catch(() => ({}));
      setFormFeedback({
        type: 'error',
        message: d.error || (editingId ? 'Failed to update coupon.' : 'Failed to create coupon.'),
      });
    }
  };

  const handleToggleActive = async (c: CouponRow, next: boolean) => {
    setTogglingId(c.id);
    setCoupons((prev) => prev.map((row) => (row.id === c.id ? { ...row, isActive: next } : row)));
    const res = await fetch('/api/coupons', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: c.id, isActive: next }),
    });
    if (!res.ok) {
      setCoupons((prev) => prev.map((row) => (row.id === c.id ? { ...row, isActive: !next } : row)));
    }
    setTogglingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/coupons?id=${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setDeleteError(d.error || 'Could not delete coupon.');
        return;
      }
      setDeleteTarget(null);
      void load();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {coupons.map((c) => {
        const isExpired = c.expiresAt ? new Date(c.expiresAt).getTime() < Date.now() : false;
        const courseLabel =
          c.scopeType === 'course' && c.courseId ? courseNameById.get(c.courseId) : null;
        return (
          <div
            key={c.id}
            className={cn(
              'flex flex-col gap-4 rounded-3xl bg-[var(--tp-coupon-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-[#9A3412]/20 transition-opacity',
              !c.isActive && 'opacity-70'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5">
                <span className="inline-block rounded-lg bg-[#9A3412]/15 px-2.5 py-0.5 font-mono text-sm font-extrabold text-[#7C2D12] dark:bg-[#FDBA74]/15 dark:text-[#FDBA74]">
                  {c.code}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Badge
                    variant={!c.isActive ? 'secondary' : isExpired ? 'destructive' : 'live'}
                    className="text-[10px]"
                  >
                    {!c.isActive ? 'Off' : isExpired ? 'Expired' : 'Active'}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px]">
                    {c.isPublic ? 'Public' : 'Private'}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Switch
                  checked={c.isActive}
                  disabled={togglingId === c.id}
                  onCheckedChange={(v) => void handleToggleActive(c, v)}
                  aria-label={c.isActive ? 'Turn coupon off' : 'Turn coupon on'}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => openEditModal(c)}
                  aria-label="Edit coupon"
                >
                  <Pencil className="h-4 w-4 text-[var(--tp-ink-muted)]" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(c);
                  }}
                  aria-label="Delete coupon"
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>

            {c.offerMessage && (
              <p className="text-xs italic text-[var(--tp-ink)]">&ldquo;{c.offerMessage}&rdquo;</p>
            )}

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Admission</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.admissionFeeDiscount)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Tuition</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.tuitionFeeDiscount)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Annual</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.annualFeeDiscount)}
                </p>
              </div>
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#9A3412]/15 pt-2 text-[11px] text-[var(--tp-ink-muted)]">
              <span className="inline-flex shrink-0 items-center gap-1">
                <Calendar className="h-3 w-3" />
                {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'No Expiry'}
              </span>
              <span className="truncate capitalize">
                {courseLabel ? courseLabel : c.scopeType === 'all' ? 'All Courses' : c.scopeType}
              </span>
            </div>
          </div>
        );
      })}

      {/* Dashed Create Coupon Card */}
      <button
        type="button"
        onClick={openCreateModal}
        className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#9A3412]/40 bg-[var(--tp-surface)]/60 p-8 text-center transition-colors hover:border-[#9A3412] hover:bg-[var(--tp-coupon-soft)]"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)]">
          <Plus className="h-5 w-5" />
        </div>
        <p className="font-extrabold text-[var(--tp-ink)]">Create Coupon</p>
        <p className="text-xs text-[var(--tp-ink-muted)]">Click here to add a new discount</p>
      </button>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Coupon' : 'Create Coupon'}</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={handleSave} className="space-y-3">
            <InlineFeedback status={formFeedback} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Coupon Code *</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="NY27"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Applies To</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.scopeType}
                  onChange={(val) =>
                    setForm({ ...form, scopeType: val, courseId: val === 'course' ? form.courseId : '' })
                  }
                  options={[
                    { value: 'all', label: 'All Courses & Plans' },
                    { value: 'course', label: 'Specific Course' },
                    { value: 'membership', label: 'Membership' },
                  ]}
                />
              </div>
            </div>

            {form.scopeType === 'course' && (
              <div className="space-y-1">
                <Label>Select Course *</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.courseId}
                  onChange={(val) => setForm({ ...form, courseId: val })}
                  placeholder="Choose a course..."
                  options={courses.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
            )}

            <div className="space-y-1">
              <Label>Offer Message (Shown to users)</Label>
              <Input
                value={form.offerMessage}
                onChange={(e) => setForm({ ...form, offerMessage: e.target.value })}
                placeholder="New Year's Offer!"
              />
            </div>
            <div className="space-y-1">
              <Label>Internal Notes</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[var(--tp-coupon-soft)] p-3.5">
              <div className="space-y-1">
                <Label className="text-xs">Admission Off (৳)</Label>
                <Input
                  type="number"
                  value={form.admissionFeeDiscount}
                  onChange={(e) => setForm({ ...form, admissionFeeDiscount: e.target.value })}
                  className="bg-[var(--tp-surface)]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tuition Off (৳)</Label>
                <Input
                  type="number"
                  value={form.tuitionFeeDiscount}
                  onChange={(e) => setForm({ ...form, tuitionFeeDiscount: e.target.value })}
                  className="bg-[var(--tp-surface)]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">First Cycle Add-on (৳)</Label>
                <Input
                  type="number"
                  value={form.firstCycleDiscount}
                  onChange={(e) => setForm({ ...form, firstCycleDiscount: e.target.value })}
                  className="bg-[var(--tp-surface)]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Annual Fee Off (৳)</Label>
                <Input
                  type="number"
                  value={form.annualFeeDiscount}
                  onChange={(e) => setForm({ ...form, annualFeeDiscount: e.target.value })}
                  className="bg-[var(--tp-surface)]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Expires At (Optional)</Label>
                <Input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Active</span>
                  <Switch
                    checked={form.isActive}
                    onCheckedChange={(v) => setForm({ ...form, isActive: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Public Visible</span>
                  <Switch
                    checked={form.isPublic}
                    onCheckedChange={(v) => setForm({ ...form, isPublic: v })}
                  />
                </label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-[#9A3412] font-bold text-white shadow-md shadow-[#9A3412]/25 hover:bg-[#7C2D12]"
              >
                {editingId ? 'Update Coupon' : 'Save Coupon'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title="Delete Coupon"
        description={
          <>
            Permanently delete coupon <strong>{deleteTarget?.code}</strong>? Past payment receipts
            will keep their recorded discount, but users won&apos;t be able to apply it again.
          </>
        }
        confirmLabel="Delete Coupon"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
