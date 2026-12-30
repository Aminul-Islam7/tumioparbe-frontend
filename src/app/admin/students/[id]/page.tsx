'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  GraduationCap,
  MapPin,
  Phone,
  Save,
  School,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { CardSkeleton } from '@/components/ui/skeleton';

interface StudentDetailData {
  student: {
    id: string;
    name: string;
    dateOfBirth: string | null;
    school: string | null;
    currentClass: string | null;
    fatherName: string | null;
    motherName: string | null;
  };
  parent: {
    id: string;
    name: string;
    phone: string;
    contactEmail: string | null;
    district: string | null;
    facebookProfile: string | null;
  };
  enrollments: Array<{
    id: string;
    courseName: string;
    batchName: string;
    batchTiming: string;
    tuitionFeeOverride: string | null;
    batchTuitionFeeOverride: string | null;
    courseTuitionFee: string;
    accessEndsAt: string;
    isActive: boolean;
  }>;
}

export default function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<StudentDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: '',
    dateOfBirth: '',
    school: '',
    currentClass: '',
    fatherName: '',
    motherName: '',
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/students/${id}`);
      if (res.ok) {
        const d: StudentDetailData = await res.json();
        setData(d);
        setForm({
          name: d.student.name,
          dateOfBirth: d.student.dateOfBirth ? d.student.dateOfBirth.slice(0, 10) : '',
          school: d.student.school || '',
          currentClass: d.student.currentClass || '',
          fatherName: d.student.fatherName || '',
          motherName: d.student.motherName || '',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Student details updated.' });
        void load();
      } else {
        const d = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: d.error || 'Failed to update student.' });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <CardSkeleton />;
  if (!data) {
    return (
      <div className="tp-surface-card rounded-3xl p-8 text-center">
        Student not found.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/students"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Students
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]">
          <User className="h-7 w-7" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)]">{data.student.name}</h2>
            <Badge variant="secondary">Student</Badge>
          </div>
          <p className="text-xs font-mono text-[var(--tp-ink-muted)]">{data.student.id}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Student Information & Parent Actions */}
        <div className="tp-surface-card rounded-3xl p-6 space-y-5 lg:col-span-2">
          <h3 className="text-base font-extrabold text-[var(--tp-ink)]">Student Information</h3>
          <form noValidate onSubmit={handleSave} className="space-y-3">
            <InlineFeedback status={feedback} />
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Date of Birth
              </Label>
              <Input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <School className="h-3.5 w-3.5" /> School
              </Label>
              <Input
                value={form.school}
                onChange={(e) => setForm({ ...form, school: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5" /> Class
              </Label>
              <Input
                value={form.currentClass}
                onChange={(e) => setForm({ ...form, currentClass: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> Father&apos;s Name
              </Label>
              <Input
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Mother&apos;s Name</Label>
              <Input
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
              />
            </div>
            <Button type="submit" disabled={saving} className="w-full rounded-full font-bold">
              <Save className="mr-1.5 h-4 w-4" /> Save Changes
            </Button>
          </form>

          <div className="space-y-2 border-t border-slate-200/70 pt-4 dark:border-slate-800/80">
            <p className="text-xs text-[var(--tp-ink-muted)] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> District:{' '}
              <strong className="text-[var(--tp-ink)]">{data.parent.district || 'Not set'}</strong>
            </p>
            <a
              href={`tel:${data.parent.phone}`}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/12 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Phone className="h-4 w-4" /> Call Parent ({data.parent.phone})
            </a>
            {data.parent.facebookProfile && (
              <a
                href={data.parent.facebookProfile}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500/12 py-2.5 text-sm font-bold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
              >
                <ExternalLink className="h-4 w-4" /> View Facebook Profile
              </a>
            )}
            <Link
              href={`/admin/users/${data.parent.id}`}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--tp-surface-subtle)] py-2.5 text-sm font-bold text-[var(--tp-ink)] hover:opacity-90"
            >
              <User className="h-4 w-4" /> View Parent Detail ({data.parent.name})
            </Link>
          </div>
        </div>

        {/* Enrollments */}
        <div className="tp-surface-card rounded-3xl p-6 space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[var(--tp-ink)]">Course Enrollments</h3>
              <p className="text-xs text-[var(--tp-ink-muted)]">
                Active and historical course enrollments
              </p>
            </div>
            <Link href="/admin/enrollments">
              <Button variant="outline" size="sm" className="rounded-full">
                Manage Enrollments
              </Button>
            </Link>
          </div>

          {data.enrollments.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--tp-ink-muted)]">
              Not enrolled in any course yet.
            </p>
          ) : (
            <div className="space-y-3">
              {data.enrollments.map((e) => {
                const eff =
                  e.tuitionFeeOverride ?? e.batchTuitionFeeOverride ?? e.courseTuitionFee;
                const src = e.tuitionFeeOverride
                  ? 'Individual'
                  : e.batchTuitionFeeOverride
                    ? 'Batch'
                    : 'Course';
                const expired = new Date(e.accessEndsAt).getTime() <= Date.now();
                return (
                  <div
                    key={e.id}
                    className="rounded-2xl bg-[var(--tp-course-soft)] p-4 ring-1 ring-sky-500/20 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="course">{e.courseName}</Badge>
                      <Badge variant={!e.isActive ? 'secondary' : expired ? 'destructive' : 'live'}>
                        {!e.isActive ? 'Inactive' : expired ? 'Expired' : 'Active'}
                      </Badge>
                    </div>
                    <p className="font-bold text-[var(--tp-ink)]">{e.batchName}</p>
                    <p className="text-xs text-[var(--tp-ink-muted)]">
                      {e.batchTiming} • Fee: <strong>৳{Number(eff).toLocaleString()}</strong> ({src})
                    </p>
                    <p className="text-xs text-[var(--tp-ink-muted)]">
                      Access ends: {new Date(e.accessEndsAt).toLocaleDateString()}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
