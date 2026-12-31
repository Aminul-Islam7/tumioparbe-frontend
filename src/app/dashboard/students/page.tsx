'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BookOpen,
  Calendar,
  Edit3,
  GraduationCap,
  Loader2,
  School,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { studentSchema, type StudentInput } from '@/lib/validators/academy';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { CardSkeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface StudentRow {
  id: string;
  name: string;
  isSelf: boolean;
  school: string | null;
  currentClass: string | null;
  dateOfBirth: string | null;
  fatherName: string | null;
  motherName: string | null;
}

export default function StudentsPage() {
  const { t, locale } = useI18n();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<FeedbackState | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentInput>({
    resolver: zodResolver(studentSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      dateOfBirth: '',
      school: '',
      currentClass: '',
      fatherName: '',
      motherName: '',
    },
  });

  const loadStudents = useCallback(async () => {
    try {
      const res = await fetch('/api/students');
      const data = await res.json();
      setStudents(data.students ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const openAdd = () => {
    setEditing(null);
    setFormFeedback(null);
    const defaultFather = students.find((s) => s.fatherName?.trim())?.fatherName?.trim() || '';
    const defaultMother = students.find((s) => s.motherName?.trim())?.motherName?.trim() || '';
    reset({
      name: '',
      dateOfBirth: '',
      school: '',
      currentClass: '',
      fatherName: defaultFather,
      motherName: defaultMother,
    });
    setModalOpen(true);
  };

  const openEdit = (s: StudentRow) => {
    setEditing(s);
    setFormFeedback(null);
    reset({
      name: s.name,
      dateOfBirth: s.dateOfBirth ? s.dateOfBirth.slice(0, 10) : '',
      school: s.school || '',
      currentClass: s.currentClass || '',
      fatherName: s.fatherName || '',
      motherName: s.motherName || '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: StudentInput) => {
    setFormFeedback(null);
    const url = editing ? `/api/students/${editing.id}` : '/api/students';
    const method = editing ? 'PATCH' : 'POST';
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormFeedback({ type: 'error', message: data.error || t.common.errorGeneric });
        return;
      }
      setModalOpen(false);
      void loadStudents();
    } catch {
      setFormFeedback({ type: 'error', message: t.common.networkError });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/students/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || t.common.errorGeneric);
        return;
      }
      toast.success('Student removed.');
      setDeleteTarget(null);
      void loadStudents();
    } catch {
      setDeleteError(t.common.networkError);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {students.map((s) => (
        <div
          key={s.id}
          className="flex flex-col gap-4 rounded-3xl bg-[var(--tp-student-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-purple-500/25"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--tp-surface)] text-[var(--tp-student-accent)] shadow-sm">
                <User className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-[var(--tp-ink)]">{s.name}</h3>
                <p className="text-xs font-medium text-[var(--tp-ink-muted)]">
                  {s.isSelf ? 'Self-Learner' : 'Student'}
                </p>
              </div>
            </div>
            {s.isSelf ? (
              <Badge variant="secondary">Self</Badge>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteTarget(s);
                }}
                className="rounded-lg p-1.5 text-[var(--tp-ink-muted)] hover:bg-red-500/10 hover:text-red-600"
                aria-label="Delete student"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="space-y-2 text-xs">
            {s.dateOfBirth && (
              <div className="flex items-center gap-2 rounded-xl bg-[var(--tp-surface)]/75 px-3 py-2 text-[var(--tp-ink)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--tp-student-accent)]" />
                <span>Born: {new Date(s.dateOfBirth).toLocaleDateString()}</span>
              </div>
            )}
            {s.school && (
              <div className="flex items-center gap-2 rounded-xl bg-[var(--tp-surface)]/75 px-3 py-2 text-[var(--tp-ink)]">
                <School className="h-3.5 w-3.5 text-[var(--tp-student-accent)]" />
                <span className="truncate">{s.school}</span>
              </div>
            )}
            {s.currentClass && (
              <div className="flex items-center gap-2 rounded-xl bg-[var(--tp-surface)]/75 px-3 py-2 text-[var(--tp-ink)]">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--tp-student-accent)]" />
                <span>Class: {s.currentClass}</span>
              </div>
            )}
            {(s.fatherName || s.motherName) && (
              <div className="space-y-0.5 rounded-xl bg-[var(--tp-surface)]/75 px-3 py-2 text-[var(--tp-ink)]">
                {s.fatherName && (
                  <p className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-[var(--tp-student-accent)]" />
                    <span>Father: {s.fatherName}</span>
                  </p>
                )}
                {s.motherName && <p className="pl-5">Mother: {s.motherName}</p>}
              </div>
            )}
          </div>

          <div className="mt-auto space-y-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => openEdit(s)}
              className="w-full rounded-full border-purple-500/40 bg-[var(--tp-surface)]/70 font-bold text-purple-700 hover:bg-[var(--tp-surface)] dark:text-purple-300"
            >
              <Edit3 className="mr-1.5 h-3.5 w-3.5" />
              {locale === 'bn' ? 'তথ্য এডিট করুন' : 'Edit Information'}
            </Button>
            <Link href={`/dashboard/courses`} className="block">
              <Button className="w-full rounded-full bg-purple-600 font-bold text-white hover:bg-purple-700 shadow-none">
                <BookOpen className="mr-1.5 h-3.5 w-3.5" />
                {locale === 'bn' ? 'কোর্সে ভর্তি করুন' : 'Enroll to a Course'}
              </Button>
            </Link>
          </div>
        </div>
      ))}

      {/* Dashed Add New Student Card (restored from original Tumio Parbe app) */}
      <button
        type="button"
        onClick={openAdd}
        className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-purple-400/50 bg-[var(--tp-surface)]/60 p-8 text-center transition-colors hover:border-purple-500 hover:bg-[var(--tp-student-soft)]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]">
          <UserPlus className="h-6 w-6" />
        </div>
        <div>
          <p className="font-extrabold text-[var(--tp-ink)]">
            {locale === 'bn' ? 'নতুন শিক্ষার্থী যুক্ত করুন' : 'Add New Student'}
          </p>
          <p className="mt-0.5 text-xs text-[var(--tp-ink-muted)]">
            {locale === 'bn' ? 'সন্তানের তথ্য যোগ করতে ক্লিক করুন' : 'Click here to add a new child'}
          </p>
        </div>
      </button>

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === 'bn'
                  ? 'শিক্ষার্থীর তথ্য এডিট'
                  : 'Edit Student'
                : locale === 'bn'
                  ? 'নতুন শিক্ষার্থী যুক্ত করুন'
                  : 'Add New Student'}
            </DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t.auth.studentNameLabel} *</Label>
                <Input {...register('name')} placeholder="e.g. Aryan Rahman" />
                {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Date of Birth *</Label>
                <Input type="date" required {...register('dateOfBirth')} />
                {errors.dateOfBirth && (
                  <p className="text-xs text-red-600">{errors.dateOfBirth.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Father&apos;s Name</Label>
                <Input {...register('fatherName')} placeholder="Optional" />
              </div>
              <div className="space-y-1">
                <Label>Mother&apos;s Name</Label>
                <Input {...register('motherName')} placeholder="Optional" />
              </div>
              <div className="space-y-1">
                <Label>School (Optional)</Label>
                <Input {...register('school')} placeholder="School name" />
              </div>
              <div className="space-y-1">
                <Label>{t.auth.studentGradeLabel} (Optional)</Label>
                <Input {...register('currentClass')} placeholder="e.g. Class 4" />
              </div>
            </div>
            <InlineFeedback status={formFeedback} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-purple-600 text-white hover:bg-purple-700"
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editing ? 'Update Student' : 'Add Student'}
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
        title="Delete Student Profile"
        description={
          <>
            Permanently remove <strong>{deleteTarget?.name}</strong>? Profiles with course
            enrollment history cannot be deleted.
          </>
        }
        confirmLabel="Delete Student"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
