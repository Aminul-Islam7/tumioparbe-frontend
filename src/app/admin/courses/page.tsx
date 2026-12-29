'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

interface Course {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  admissionFee: string;
  tuitionFee: string;
  allowanceDays: number;
  annualFeeEnabled: boolean;
  annualFeeAmount: string;
  isActive: boolean;
  batches: Array<{ id: string; name: string; timingDisplay: string }>;
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [admissionFee, setAdmissionFee] = useState('500');
  const [tuitionFee, setTuitionFee] = useState('1000');
  const [allowanceDays, setAllowanceDays] = useState('30');
  const [annualEnabled, setAnnualEnabled] = useState(false);
  const [annualAmount, setAnnualAmount] = useState('500');
  const [saving, setSaving] = useState(false);

  // Batch quick-add
  const [batchCourseId, setBatchCourseId] = useState('');
  const [batchName, setBatchName] = useState('');
  const [batchTiming, setBatchTiming] = useState('');
  const [batchWhatsapp, setBatchWhatsapp] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/courses?all=true');
    const data = await res.json();
    const list: Course[] = data.courses ?? [];
    setCourses(list);
    if (!batchCourseId && list[0]) setBatchCourseId(list[0].id);
  }, [batchCourseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          nameBn: nameBn.trim(),
          admissionFee: Number(admissionFee),
          tuitionFee: Number(tuitionFee),
          allowanceDays: Number(allowanceDays),
          annualFeeEnabled: annualEnabled,
          annualFeeAmount: Number(annualAmount),
          audienceType: 'kids',
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create course.');
        return;
      }
      toast.success('Course created.');
      setSlug('');
      setName('');
      setNameBn('');
      void load();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAnnualFee = async (course: Course, nextVal: boolean) => {
    const res = await fetch(`/api/courses/${course.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ annualFeeEnabled: nextVal }),
    });
    if (res.ok) {
      toast.success(`Annual Platform & Session Fee ${nextVal ? 'enabled' : 'disabled'}.`);
      void load();
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCourseId || !batchName.trim()) return;
    const res = await fetch('/api/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseId: batchCourseId,
        name: batchName.trim(),
        timingDisplay: batchTiming.trim(),
        whatsappGroupLink: batchWhatsapp.trim(),
        isVisible: true,
      }),
    });
    if (res.ok) {
      toast.success('Batch added.');
      setBatchName('');
      setBatchTiming('');
      setBatchWhatsapp('');
      void load();
    } else {
      toast.error('Failed to add batch.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Courses & Batches</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Course</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCourse} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Slug</Label>
                  <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="abritti-kids" required />
                </div>
                <div className="space-y-1">
                  <Label>Allowance Days</Label>
                  <Input type="number" value={allowanceDays} onChange={(e) => setAllowanceDays(e.target.value)} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Name (English)</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Name (Bangla)</Label>
                  <Input value={nameBn} onChange={(e) => setNameBn(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Admission Fee (৳)</Label>
                  <Input type="number" value={admissionFee} onChange={(e) => setAdmissionFee(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Tuition Fee (৳)</Label>
                  <Input type="number" value={tuitionFee} onChange={(e) => setTuitionFee(e.target.value)} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-3">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <Switch checked={annualEnabled} onCheckedChange={setAnnualEnabled} />
                  <span>Annual Platform & Session Fee</span>
                </div>
                <Input
                  type="number"
                  value={annualAmount}
                  onChange={(e) => setAnnualAmount(e.target.value)}
                  className="w-28 h-8"
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
                Create Course
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Batch to Course</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateBatch} className="space-y-3">
              <div className="space-y-1">
                <Label>Course</Label>
                <select
                  value={batchCourseId}
                  onChange={(e) => setBatchCourseId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Batch Name</Label>
                <Input value={batchName} onChange={(e) => setBatchName(e.target.value)} placeholder="Batch A (Fri-Sat)" required />
              </div>
              <div className="space-y-1">
                <Label>Timing Display</Label>
                <Input value={batchTiming} onChange={(e) => setBatchTiming(e.target.value)} placeholder="Fri & Sat, 5:00 PM" />
              </div>
              <div className="space-y-1">
                <Label>WhatsApp Group Link (Optional)</Label>
                <Input value={batchWhatsapp} onChange={(e) => setBatchWhatsapp(e.target.value)} placeholder="https://chat.whatsapp.com/..." />
              </div>
              <Button type="submit" variant="secondary">
                <Plus className="mr-1.5 h-4 w-4" /> Add Batch
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Existing Courses List */}
      <div className="space-y-3">
        {courses.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold">{c.name}</p>
                  <Badge variant="course">{c.allowanceDays}d</Badge>
                  <Badge variant="outline">৳{Number(c.tuitionFee).toLocaleString()}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Slug: {c.slug} • {c.batches.length} batch(es)
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={c.annualFeeEnabled}
                  onCheckedChange={(v) => handleToggleAnnualFee(c, v)}
                />
                Annual Fee (৳{Number(c.annualFeeAmount).toLocaleString()})
              </label>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
