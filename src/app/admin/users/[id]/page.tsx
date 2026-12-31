'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Laptop,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Save,
  Send,
  Shield,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { CardSkeleton } from '@/components/ui/skeleton';
import { DistrictSelect } from '@/components/shared/district-select';
import { CustomSelect } from '@/components/ui/custom-select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface UserDetail {
  user: {
    id: string;
    name: string;
    phone: string;
    contactEmail: string | null;
    district: string | null;
    facebookProfile: string | null;
    role: 'user' | 'teacher' | 'admin';
    accountType: string;
    maxDevices: number | null;
    isActive: boolean;
    createdAt: string;
  };
  students: Array<{
    id: string;
    name: string;
    dateOfBirth: string | null;
    school: string | null;
    enrollments: Array<{ courseName: string; batchName: string; isActive: boolean }>;
  }>;
  activeSessions: Array<{ id: string; deviceLabel: string | null; updatedAt: string }>;
  teacherAssignments: Array<{
    id: string;
    courseName: string;
    batchName: string | null;
  }>;
}

interface CourseOpt {
  id: string;
  name: string;
  batches: Array<{ id: string; name: string }>;
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserDetail | null>(null);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    district: '',
    contactEmail: '',
    facebookProfile: '',
    role: 'user' as 'user' | 'teacher' | 'admin',
    maxDevices: '2',
  });
  const [newPassword, setNewPassword] = useState('');
  const [childOpen, setChildOpen] = useState(false);
  const [childForm, setChildForm] = useState({ name: '', dateOfBirth: '', school: '', currentClass: '' });
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignBatchId, setAssignBatchId] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<FeedbackState | null>(null);
  const [pwFeedback, setPwFeedback] = useState<FeedbackState | null>(null);
  const [phoneConfirmOpen, setPhoneConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [uRes, cRes] = await Promise.all([
        fetch(`/api/admin/users/${id}`),
        fetch('/api/courses?all=true'),
      ]);
      if (uRes.ok) {
        const d: UserDetail = await uRes.json();
        setData(d);
        setForm({
          name: d.user.name,
          phone: d.user.phone,
          district: d.user.district || '',
          contactEmail: d.user.contactEmail || '',
          facebookProfile: d.user.facebookProfile || '',
          role: d.user.role,
          maxDevices: d.user.maxDevices === null ? '' : String(d.user.maxDevices),
        });
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setCourses(cd.courses ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const executeSave = async () => {
    setSaveFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          district: form.district || undefined,
          contactEmail: form.contactEmail,
          facebookProfile: form.facebookProfile,
          role: form.role,
          maxDevices: form.maxDevices ? Number(form.maxDevices) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveFeedback({ type: 'error', message: json.error || 'Could not update user.' });
        return;
      }
      setSaveFeedback({ type: 'success', message: 'User details saved.' });
      setPhoneConfirmOpen(false);
      void load();
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const prevPhone = (data?.user.phone ?? '').trim();
    const nextPhone = form.phone.trim();
    if (prevPhone && nextPhone && prevPhone !== nextPhone) {
      setPhoneConfirmOpen(true);
      return;
    }
    await executeSave();
  };

  const handleChangePassword = async () => {
    setPwFeedback(null);
    if (newPassword.length < 6) {
      setPwFeedback({ type: 'error', message: 'Password must be at least 6 characters.' });
      return;
    }
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    if (res.ok) {
      setPwFeedback({
        type: 'success',
        message: 'Password updated. SMS (masked in logs) & email alert sent.',
      });
      setNewPassword('');
      void load();
    } else {
      const json = await res.json().catch(() => ({}));
      setPwFeedback({ type: 'error', message: json.error || 'Could not update password.' });
    }
  };

  const handleResetLink = async (sendSms: boolean) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate_reset_link', userId: id, sendSms }),
    });
    const json = await res.json();
    if (res.ok && json.resetUrl) {
      await navigator.clipboard.writeText(json.resetUrl).catch(() => {});
      toast.success(
        sendSms ? 'Reset link sent via SMS and copied!' : 'Reset link copied to clipboard!'
      );
    }
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(childForm),
    });
    if (res.ok) {
      toast.success('Child registered under user.');
      setChildOpen(false);
      setChildForm({ name: '', dateOfBirth: '', school: '', currentClass: '' });
      void load();
    } else {
      toast.error('Could not add child.');
    }
  };

  const handleAssignTeacher = async () => {
    if (!assignCourseId) return;
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'assign_teacher',
        teacherId: id,
        courseId: assignCourseId,
        batchId: assignBatchId || null,
      }),
    });
    if (res.ok) {
      toast.success('Teacher assigned.');
      setAssignCourseId('');
      setAssignBatchId('');
      void load();
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remove_teacher_assignment', assignmentId }),
    });
    void load();
  };

  if (loading) return <CardSkeleton />;
  if (!data) {
    return (
      <div className="tp-surface-card rounded-3xl p-8 text-center">User not found.</div>
    );
  }

  const selectedCourse = courses.find((c) => c.id === assignCourseId);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Users
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold text-[var(--tp-ink)]">{data.user.name}</h2>
            <Badge
              className="capitalize"
              variant={
                data.user.role === 'admin'
                  ? 'default'
                  : data.user.role === 'teacher'
                    ? 'resource'
                    : 'course'
              }
            >
              {data.user.role === 'admin' && <Shield className="h-3 w-3" />}
              {data.user.role}
            </Badge>
          </div>
          <p className="text-xs text-[var(--tp-ink-muted)]">
            Joined {new Date(data.user.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={`tel:${data.user.phone}`}>
            <Button variant="outline" size="sm" className="rounded-full">
              <Phone className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Call {data.user.phone}
            </Button>
          </a>
          {data.user.facebookProfile && (
            <a href={data.user.facebookProfile} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" className="rounded-full">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5 text-sky-600" /> View Facebook
              </Button>
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left: Contact & Role Edit */}
        <div className="tp-surface-card rounded-3xl p-6 space-y-5 lg:col-span-2">
          <h3 className="text-base font-extrabold text-[var(--tp-ink)]">Contact Information</h3>
          <form noValidate onSubmit={handleSave} className="space-y-3">
            <InlineFeedback status={saveFeedback} />
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Phone Number (Primary Login ID)</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> District
              </Label>
              <DistrictSelect
                triggerClassName="h-10 rounded-xl"
                value={form.district}
                onChange={(val) => setForm({ ...form, district: val })}
              />
            </div>
            <div className="space-y-1">
              <Label>Email (Optional)</Label>
              <Input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Facebook URL (Optional)</Label>
              <Input
                value={form.facebookProfile}
                onChange={(e) => setForm({ ...form, facebookProfile: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Role</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.role}
                  onChange={(val) => setForm({ ...form, role: val as 'user' | 'teacher' | 'admin' })}
                  options={[
                    { value: 'user', label: 'User' },
                    { value: 'teacher', label: 'Teacher' },
                    { value: 'admin', label: 'Admin' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label>Max Devices</Label>
                <Input
                  type="number"
                  placeholder="Unlimited"
                  value={form.maxDevices}
                  onChange={(e) => setForm({ ...form, maxDevices: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" disabled={saving} className="w-full rounded-full font-bold">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Save Changes
            </Button>
          </form>

          {/* Password Controls */}
          <div className="space-y-2.5 border-t border-slate-200/70 pt-4 dark:border-slate-800/80">
            <h4 className="text-sm font-bold text-[var(--tp-ink)] flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-[var(--tp-cta)]" /> Password Control
            </h4>
            <InlineFeedback status={pwFeedback} />
            <div className="flex gap-2">
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Set new password..."
              />
              <Button type="button" variant="secondary" onClick={handleChangePassword}>
                Set
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full text-xs"
                onClick={() => handleResetLink(false)}
              >
                <Copy className="mr-1 h-3 w-3" /> Copy Reset Link
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full text-xs"
                onClick={() => handleResetLink(true)}
              >
                <Send className="mr-1 h-3 w-3" /> SMS Reset Link
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Children, Teacher Assignments, Active Sessions */}
        <div className="space-y-6 lg:col-span-3">
          {/* Children */}
          <div className="tp-surface-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[var(--tp-ink)]">Children</h3>
                <p className="text-xs text-[var(--tp-ink-muted)]">
                  Students registered under this account
                </p>
              </div>
              <Button
                size="sm"
                className="rounded-full bg-purple-600 text-white hover:bg-purple-700"
                onClick={() => setChildOpen(true)}
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Child
              </Button>
            </div>

            {data.students.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--tp-ink-muted)]">
                No students registered under this user.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.students.map((st) => (
                  <Link
                    key={st.id}
                    href={`/admin/students/${st.id}`}
                    className="block rounded-2xl bg-[var(--tp-student-soft)] p-4 ring-1 ring-purple-500/20 hover:opacity-95"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[var(--tp-ink)]">{st.name}</p>
                      <span className="text-xs text-[var(--tp-student-accent)] font-semibold">
                        View →
                      </span>
                    </div>
                    <p className="text-xs text-[var(--tp-ink-muted)]">
                      {st.school ? `School: ${st.school}` : 'No school'}
                      {st.dateOfBirth ? ` • Born: ${new Date(st.dateOfBirth).toLocaleDateString()}` : ''}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Teacher Course/Batch Assignments */}
          {(data.user.role === 'teacher' || data.user.role === 'admin') && (
            <div className="tp-surface-card rounded-3xl p-6 space-y-4">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--tp-ink)]">
                <GraduationCap className="h-5 w-5 text-[var(--tp-course-accent)]" />
                Teacher Batch Assignments
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <CustomSelect
                  size="sm"
                  value={assignCourseId}
                  onChange={(val) => {
                    setAssignCourseId(val);
                    setAssignBatchId('');
                  }}
                  placeholder="Select course..."
                  options={courses.map((c) => ({ value: c.id, label: c.name }))}
                />
                <CustomSelect
                  size="sm"
                  value={assignBatchId}
                  onChange={setAssignBatchId}
                  disabled={!selectedCourse}
                  placeholder="All batches in course"
                  options={[
                    { value: '', label: 'All batches in course' },
                    ...(selectedCourse?.batches.map((b) => ({ value: b.id, label: b.name })) ?? []),
                  ]}
                />
                <Button size="sm" onClick={handleAssignTeacher} disabled={!assignCourseId}>
                  Assign
                </Button>
              </div>
              <div className="space-y-2">
                {data.teacherAssignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--tp-course-soft)] px-3.5 py-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--tp-ink)]">
                      {a.courseName} — {a.batchName || 'All Batches'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAssignment(a.id)}
                      className="text-red-600 hover:opacity-80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Sessions */}
          <div className="tp-surface-card rounded-3xl p-6 space-y-3">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--tp-ink)]">
              <Laptop className="h-4 w-4 text-[var(--tp-ink-muted)]" />
              Active Devices ({data.activeSessions.length})
            </h3>
            {data.activeSessions.length === 0 ? (
              <p className="text-xs text-[var(--tp-ink-muted)]">No active sessions.</p>
            ) : (
              <div className="space-y-2">
                {data.activeSessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--tp-surface-subtle)] px-3.5 py-2 text-xs"
                  >
                    <span className="font-medium text-[var(--tp-ink)]">
                      {s.deviceLabel || 'Unknown Device'}
                    </span>
                    <span className="text-[var(--tp-ink-muted)]">
                      {new Date(s.updatedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Child Modal */}
      <Dialog open={childOpen} onOpenChange={setChildOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Register Child Under {data.user.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddChild} className="space-y-3">
            <div className="space-y-1">
              <Label>Student Name *</Label>
              <Input
                value={childForm.name}
                onChange={(e) => setChildForm({ ...childForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Date of Birth *</Label>
                <Input
                  type="date"
                  required
                  value={childForm.dateOfBirth}
                  onChange={(e) => setChildForm({ ...childForm, dateOfBirth: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Class</Label>
                <Input
                  value={childForm.currentClass}
                  onChange={(e) => setChildForm({ ...childForm, currentClass: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>School</Label>
              <Input
                value={childForm.school}
                onChange={(e) => setChildForm({ ...childForm, school: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setChildOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-purple-600 text-white shadow-md shadow-purple-500/25 hover:bg-purple-700">
                Add Child
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={phoneConfirmOpen} onOpenChange={setPhoneConfirmOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>Confirm Phone Number Change</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-[var(--tp-ink-muted)]">
            <p>
              Changing this user&apos;s login phone number is a critical security action. SMS
              alerts will be sent to both the old and new numbers.
            </p>
            <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Current Phone:</span>
                <span className="font-mono font-bold text-[var(--tp-ink)]">{data?.user.phone}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">New Phone:</span>
                <span className="font-mono font-bold text-red-600 dark:text-red-400">
                  {form.phone.trim()}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setPhoneConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => void executeSave()}
            >
              {saving ? 'Updating...' : 'Confirm Change'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
