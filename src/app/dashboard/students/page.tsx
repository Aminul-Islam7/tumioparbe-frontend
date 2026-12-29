'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { studentSchema, type StudentInput } from '@/lib/validators/academy';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';

interface StudentRow {
  id: string;
  name: string;
  isSelf: boolean;
  school: string | null;
  currentClass: string | null;
  dateOfBirth: string | null;
}

export default function StudentsPage() {
  const { t } = useI18n();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentInput>({
    resolver: zodResolver(studentSchema),
    defaultValues: { name: '', school: '', currentClass: '', dateOfBirth: '' },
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

  const onSubmit = async (values: StudentInput) => {
    const res = await fetch('/api/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || t.common.errorGeneric);
      return;
    }
    toast.success('Student added.');
    reset();
    void loadStudents();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error(t.common.errorGeneric);
      return;
    }
    toast.success('Student removed.');
    void loadStudents();
  };

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{t.dashboard.myStudents}</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">{t.dashboard.addStudent}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="name">{t.auth.studentNameLabel}</Label>
                <Input id="name" {...register('name')} placeholder="e.g. Aryan Rahman" />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="currentClass">{t.auth.studentGradeLabel}</Label>
                <Input id="currentClass" {...register('currentClass')} placeholder="e.g. Class 4" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="school">School</Label>
                <Input id="school" {...register('school')} placeholder="Optional" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input id="dateOfBirth" type="date" {...register('dateOfBirth')} />
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                {t.dashboard.addStudent}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          {loading ? (
            <CardSkeleton />
          ) : students.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              No students added yet.
            </Card>
          ) : (
            students.map((s) => (
              <Card key={s.id}>
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <User className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold">{s.name}</p>
                        {s.isSelf && <Badge variant="secondary">Self</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[s.currentClass, s.school].filter(Boolean).join(' • ') || 'Student Profile'}
                      </p>
                    </div>
                  </div>
                  {!s.isSelf && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(s.id)}
                      aria-label="Delete student"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
