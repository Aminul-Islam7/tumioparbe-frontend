'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Tag,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface BatchRow {
  id: string;
  courseId: string;
  name: string;
  timingDisplay: string;
  isVisible: boolean;
}

interface CouponOption {
  id: string;
  code: string;
  offerMessage: string | null;
  scopeType: string;
  courseId: string | null;
  isPublic: boolean;
  isActive: boolean;
  expiresAt: string | null;
}

interface CourseRow {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  descriptionBn: string | null;
  admissionFee: string;
  tuitionFee: string;
  allowanceDays: number;
  annualFeeEnabled: boolean;
  annualFeeAmount: string;
  featuredCouponId: string | null;
  featuredCoupon?: CouponOption | null;
  isActive: boolean;
  batches: BatchRow[];
  studentCount?: number;
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [coupons, setCoupons] = useState<CouponOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRow | null>(null);
  const [cForm, setCForm] = useState({
    slug: '',
    name: '',
    nameBn: '',
    description: '',
    admissionFee: '500',
    tuitionFee: '1000',
    allowanceDays: '30',
    annualFeeEnabled: false,
    annualFeeAmount: '500',
    featuredCouponId: '',
    isActive: true,
  });
  const [savingCourse, setSavingCourse] = useState(false);
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<CourseRow | null>(null);
  const [deletingCourse, setDeletingCourse] = useState(false);
  const [deleteCourseError, setDeleteCourseError] = useState<string | null>(null);
  const [courseFeedback, setCourseFeedback] = useState<FeedbackState | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<FeedbackState | null>(null);

  const [batchModalCourseId, setBatchModalCourseId] = useState<string | null>(null);
  const [bForm, setBForm] = useState({ name: '', timingDisplay: '', whatsappGroupLink: '' });
  const [savingBatch, setSavingBatch] = useState(false);

  const load = useCallback(async () => {
    try {
      const [coursesRes, couponsRes] = await Promise.all([
        fetch('/api/courses?all=true'),
        fetch('/api/coupons'),
      ]);
      const data = await coursesRes.json();
      setCourses(data.courses ?? []);
      if (couponsRes.ok) {
        const cd = await couponsRes.json();
        setCoupons(cd.coupons ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNewCourse = () => {
    setEditingCourse(null);
    setCourseFeedback(null);
    setCForm({
      slug: '',
      name: '',
      nameBn: '',
      description: '',
      admissionFee: '500',
      tuitionFee: '1000',
      allowanceDays: '30',
      annualFeeEnabled: false,
      annualFeeAmount: '500',
      featuredCouponId: '',
      isActive: true,
    });
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: CourseRow) => {
    setEditingCourse(c);
    setCourseFeedback(null);
    setCForm({
      slug: c.slug,
      name: c.name,
      nameBn: c.nameBn || '',
      description: c.description || '',
      admissionFee: String(Number(c.admissionFee)),
      tuitionFee: String(Number(c.tuitionFee)),
      allowanceDays: String(c.allowanceDays),
      annualFeeEnabled: c.annualFeeEnabled,
      annualFeeAmount: String(Number(c.annualFeeAmount)),
      featuredCouponId: c.featuredCouponId || '',
      isActive: c.isActive,
    });
    setCourseModalOpen(true);
  };

  const saveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseFeedback(null);
    if (!cForm.slug.trim() || !cForm.name.trim()) {
      setCourseFeedback({ type: 'error', message: 'Slug and course name are required.' });
      return;
    }
    setSavingCourse(true);
    try {
      const url = editingCourse ? `/api/courses/${editingCourse.id}` : '/api/courses';
      const method = editingCourse ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cForm.slug.trim().toLowerCase(),
          name: cForm.name.trim(),
          nameBn: cForm.nameBn.trim(),
          description: cForm.description.trim(),
          admissionFee: Number(cForm.admissionFee),
          tuitionFee: Number(cForm.tuitionFee),
          allowanceDays: Number(cForm.allowanceDays),
          annualFeeEnabled: cForm.annualFeeEnabled,
          annualFeeAmount: Number(cForm.annualFeeAmount),
          audienceType: 'kids',
          featuredCouponId: cForm.featuredCouponId || null,
          isActive: cForm.isActive,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setCourseFeedback({ type: 'error', message: d.error || 'Could not save course.' });
        return;
      }
      setCourseModalOpen(false);
      void load();
    } finally {
      setSavingCourse(false);
    }
  };

  const confirmDeleteCourse = async () => {
    if (!deleteCourseTarget) return;
    setDeletingCourse(true);
    setDeleteCourseError(null);
    try {
      const res = await fetch(`/api/courses/${deleteCourseTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success('Course deleted.');
        setDeleteCourseTarget(null);
        void load();
      } else {
        setDeleteCourseError(data.error || 'Cannot delete course.');
      }
    } finally {
      setDeletingCourse(false);
    }
  };

  const saveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchModalCourseId) return;
    setBatchFeedback(null);
    if (!bForm.name.trim()) {
      setBatchFeedback({ type: 'error', message: 'Batch name is required.' });
      return;
    }
    setSavingBatch(true);
    try {
      const res = await fetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: batchModalCourseId,
          name: bForm.name.trim(),
          timingDisplay: bForm.timingDisplay.trim(),
          whatsappGroupLink: bForm.whatsappGroupLink.trim(),
          isVisible: true,
        }),
      });
      if (res.ok) {
        setBatchModalCourseId(null);
        setBForm({ name: '', timingDisplay: '', whatsappGroupLink: '' });
        void load();
      } else {
        const d = await res.json().catch(() => ({}));
        setBatchFeedback({ type: 'error', message: d.error || 'Could not add batch.' });
      }
    } finally {
      setSavingBatch(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {courses.map((c) => (
        <div
          key={c.id}
          className="tp-surface-card rounded-3xl p-5 sm:p-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left Course Overview */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-[var(--tp-ink)]">{c.name}</h3>
                    {c.featuredCoupon && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#E6327C] to-[#C2410C] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                        <Tag className="h-3 w-3" />
                        Offer
                      </span>
                    )}
                    {!c.isActive && <Badge variant="secondary">Hidden</Badge>}
                  </div>
                  {c.nameBn && <p className="text-xs font-medium text-[var(--tp-ink-muted)]">{c.nameBn}</p>}
                  {c.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--tp-ink-muted)]">
                      {c.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="icon" onClick={() => openEditCourse(c)} aria-label="Edit course">
                  <Edit3 className="h-4 w-4 text-[var(--tp-ink-muted)]" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setDeleteCourseError(null);
                    setDeleteCourseTarget(c);
                  }}
                  aria-label="Delete course"
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3">
                <p className="text-[var(--tp-ink-muted)]">Admission Fee</p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                  ৳{Number(c.admissionFee).toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3">
                <p className="text-[var(--tp-ink-muted)]">Tuition ({c.allowanceDays}d)</p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                  ৳{Number(c.tuitionFee).toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3 col-span-2 sm:col-span-1">
                <p className="text-[var(--tp-ink-muted)]">Annual Fee</p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                  {c.annualFeeEnabled ? `৳${Number(c.annualFeeAmount).toLocaleString()}` : '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3 flex items-center justify-between">
                <span className="text-[var(--tp-ink-muted)]">Students</span>
                <span className="text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                  {c.studentCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3 flex items-center justify-between">
                <span className="text-[var(--tp-ink-muted)]">Batches</span>
                <span className="text-base font-extrabold tabular-nums text-[var(--tp-ink)]">
                  {c.batches.length}
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3 col-span-2 flex items-center justify-between gap-3">
                <span className="shrink-0 text-[var(--tp-ink-muted)]">Slug</span>
                <span className="font-mono font-semibold text-[var(--tp-ink)] break-all text-right">
                  {c.slug}
                </span>
              </div>
            </div>
          </div>

          {/* Right Batches Column */}
          <div className="lg:col-span-6 space-y-3 border-t border-slate-200/70 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 dark:border-slate-800/80">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[var(--tp-ink)]">Batches</h4>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full border-[var(--tp-cta)]/40 text-[var(--tp-cta)] hover:bg-[var(--tp-cta-soft)]"
                onClick={() => {
                  setBatchModalCourseId(c.id);
                  setBForm({ name: '', timingDisplay: '', whatsappGroupLink: '' });
                }}
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Batch
              </Button>
            </div>

            {c.batches.length === 0 ? (
              <p className="rounded-2xl bg-[var(--tp-surface-subtle)] p-4 text-center text-xs text-[var(--tp-ink-muted)]">
                No batches yet.
              </p>
            ) : (
              <div className="space-y-2">
                {c.batches.map((b) => (
                  <Link
                    key={b.id}
                    href={`/admin/courses/${c.id}/batches/${b.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3 transition-colors hover:bg-[var(--tp-course-soft)]"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--tp-ink)]">
                        {b.isVisible ? (
                          <Unlock className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        <span className="truncate">{b.name}</span>
                      </p>
                      <p className="text-xs text-[var(--tp-ink-muted)]">
                        {b.timingDisplay || 'No timing set'}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--tp-course-accent)]">
                      <Users className="h-3.5 w-3.5" /> Manage →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}

      {/* Dashed Add New Course Card (restored from old app) */}
      <button
        type="button"
        onClick={openNewCourse}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-sky-400/50 bg-[var(--tp-surface)]/50 p-10 text-center transition-colors hover:border-sky-500 hover:bg-[var(--tp-course-soft)]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]">
          <Plus className="h-6 w-6" />
        </div>
        <p className="font-extrabold text-[var(--tp-ink)]">Add New Course</p>
        <p className="text-xs text-[var(--tp-ink-muted)]">
          Create a new course with batches, allowance days, and annual fee settings
        </p>
      </button>

      {/* Course Create / Edit Modal */}
      <Dialog open={courseModalOpen} onOpenChange={setCourseModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle>{editingCourse ? 'Edit Course' : 'Add New Course'}</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={saveCourse} className="space-y-3.5">
            <InlineFeedback status={courseFeedback} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Slug *</Label>
                <Input
                  value={cForm.slug}
                  onChange={(e) => setCForm({ ...cForm, slug: e.target.value })}
                  placeholder="abritti-kids"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Allowance Days *</Label>
                <Input
                  type="number"
                  value={cForm.allowanceDays}
                  onChange={(e) => setCForm({ ...cForm, allowanceDays: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Course Name (EN) *</Label>
                <Input
                  value={cForm.name}
                  onChange={(e) => setCForm({ ...cForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Course Name (BN)</Label>
                <Input
                  value={cForm.nameBn}
                  onChange={(e) => setCForm({ ...cForm, nameBn: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                value={cForm.description}
                onChange={(e) => setCForm({ ...cForm, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Admission Fee (৳)</Label>
                <Input
                  type="number"
                  value={cForm.admissionFee}
                  onChange={(e) => setCForm({ ...cForm, admissionFee: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Tuition Fee (৳)</Label>
                <Input
                  type="number"
                  value={cForm.tuitionFee}
                  onChange={(e) => setCForm({ ...cForm, tuitionFee: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[var(--tp-surface-subtle)] p-3">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <Switch
                  checked={cForm.annualFeeEnabled}
                  onCheckedChange={(v) => setCForm({ ...cForm, annualFeeEnabled: v })}
                />
                Annual Platform & Session Fee
              </label>
              <Input
                type="number"
                value={cForm.annualFeeAmount}
                onChange={(e) => setCForm({ ...cForm, annualFeeAmount: e.target.value })}
                className="h-8 w-24"
              />
            </div>
            <label className="flex items-center justify-between text-xs font-semibold">
              <span>Course is active</span>
              <Switch
                checked={cForm.isActive}
                onCheckedChange={(v) => setCForm({ ...cForm, isActive: v })}
              />
            </label>
            <div className="space-y-1.5">
              <Label>Featured Promotion</Label>
              <CustomSelect
                size="sm"
                triggerClassName="h-10 text-sm"
                value={cForm.featuredCouponId}
                onChange={(val) => setCForm({ ...cForm, featuredCouponId: val })}
                placeholder="No featured promotion"
                options={[
                  { value: '', label: 'None (no featured offer)' },
                  ...coupons
                    .filter(
                      (cp) =>
                        cp.isActive &&
                        cp.isPublic &&
                        (!cp.expiresAt || new Date(cp.expiresAt).getTime() > Date.now()) &&
                        (cp.scopeType === 'all' ||
                          (cp.scopeType === 'course' &&
                            (!editingCourse || cp.courseId === editingCourse.id)))
                    )
                    .map((cp) => ({
                      value: cp.id,
                      label: cp.offerMessage ? `${cp.code} — ${cp.offerMessage}` : cp.code,
                    })),
                ]}
              />
              <p className="text-[11px] text-[var(--tp-ink-muted)]">
                Select a public active coupon to promote on this course&apos;s enrollment card.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCourseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingCourse} className="rounded-full font-bold">
                {savingCourse && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Batch Modal */}
      <Dialog
        open={Boolean(batchModalCourseId)}
        onOpenChange={(o) => !o && setBatchModalCourseId(null)}
      >
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Add Batch</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={saveBatch} className="space-y-3">
            <InlineFeedback status={batchFeedback} />
            <div className="space-y-1">
              <Label>Batch Name *</Label>
              <Input
                value={bForm.name}
                onChange={(e) => setBForm({ ...bForm, name: e.target.value })}
                placeholder="e.g. Tuesday 8 PM"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Timing Display</Label>
              <Input
                value={bForm.timingDisplay}
                onChange={(e) => setBForm({ ...bForm, timingDisplay: e.target.value })}
                placeholder="Tue & Thu, 8:00 PM"
              />
            </div>
            <div className="space-y-1">
              <Label>WhatsApp Group Link (Optional)</Label>
              <Input
                value={bForm.whatsappGroupLink}
                onChange={(e) => setBForm({ ...bForm, whatsappGroupLink: e.target.value })}
                placeholder="https://chat.whatsapp.com/..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBatchModalCourseId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingBatch} className="rounded-full font-bold">
                {savingBatch && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Batch
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteCourseTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteCourseTarget(null);
            setDeleteCourseError(null);
          }
        }}
        title={
          deleteCourseTarget &&
          (deleteCourseTarget.batches.length > 0 || (deleteCourseTarget.studentCount ?? 0) > 0)
            ? 'Course Cannot Be Deleted'
            : 'Delete Course'
        }
        description={
          deleteCourseTarget &&
          (deleteCourseTarget.batches.length > 0 || (deleteCourseTarget.studentCount ?? 0) > 0) ? (
            <>
              <strong>{deleteCourseTarget.name}</strong> has{' '}
              {deleteCourseTarget.batches.length} batch
              {deleteCourseTarget.batches.length === 1 ? '' : 'es'} and{' '}
              {deleteCourseTarget.studentCount ?? 0} enrolled student
              {(deleteCourseTarget.studentCount ?? 0) === 1 ? '' : 's'}. Remove or move them first,
              or hide this course instead of deleting it.
            </>
          ) : (
            <>
              Permanently delete <strong>{deleteCourseTarget?.name}</strong>? This action cannot be
              undone.
            </>
          )
        }
        blocked={Boolean(
          deleteCourseTarget &&
            (deleteCourseTarget.batches.length > 0 || (deleteCourseTarget.studentCount ?? 0) > 0)
        )}
        confirmLabel="Delete Course"
        loading={deletingCourse}
        error={deleteCourseError}
        onConfirm={confirmDeleteCourse}
      />
    </div>
  );
}
