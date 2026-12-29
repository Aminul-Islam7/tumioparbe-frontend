'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface EnrollmentRow {
  id: string;
  student: { name: string };
  course: { name: string };
  batch: { name: string };
  accessEndsAt: string;
  pendingDeductionDays: number;
  annualFeePaidYear: number | null;
  annualFeeWaivedYear: number | null;
  accessState: { hasAccess: boolean; remainingDays: number; emergencyActive: boolean };
}

export default function AdminEnrollmentsPage() {
  const [rows, setRows] = useState<EnrollmentRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/enrollments?all=true');
    const data = await res.json();
    setRows(data.enrollments ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const extendDays = async (id: string, days: number, deductOnNextRenewal: boolean) => {
    const res = await fetch(`/api/enrollments/${id}/admin-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'extend', days, deductOnNextRenewal }),
    });
    if (res.ok) {
      toast.success(`Extended by +${days} days.`);
      void load();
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
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Enrollments & Access Control</h1>

      <div className="space-y-3">
        {rows.map((r) => (
          <Card key={r.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold">{r.student.name}</p>
                  <Badge variant={r.accessState.hasAccess ? 'live' : 'destructive'}>
                    {r.accessState.hasAccess ? `${r.accessState.remainingDays}d left` : 'Expired'}
                  </Badge>
                  {r.pendingDeductionDays > 0 && (
                    <Badge variant="warning">-{r.pendingDeductionDays}d pending</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {r.course.name} • {r.batch.name} • Ends {new Date(r.accessEndsAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => extendDays(r.id, 7, false)}>
                  <CalendarPlus className="mr-1 h-3.5 w-3.5" /> +7d Gift
                </Button>
                <Button size="sm" variant="outline" onClick={() => extendDays(r.id, 3, true)}>
                  +3d (Deduct Next)
                </Button>
                <Button size="sm" variant="secondary" onClick={() => waiveAnnual(r.id)}>
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Waive Annual Fee
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
