'use client';

import React, { useEffect, useState } from 'react';
import { Users, GraduationCap, CreditCard, BookOpen, AlertCircle, Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';

interface OverviewData {
  kpis: {
    totalUsers: number;
    totalTeachers: number;
    totalStudents: number;
    activeCourses: number;
    activeEnrollments: number;
    expiredEnrollments: number;
    totalRevenue: number;
  };
  recentPayments: Array<{
    id: string;
    receiptNumber: string;
    payerName: string;
    totalAmount: string;
    purpose: string;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    actionType: string;
    severity: string;
    createdAt: string;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!data) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        Administrator access required to view this console.
      </Card>
    );
  }

  const stats = [
    { label: 'Total Revenue', value: `৳${data.kpis.totalRevenue.toLocaleString()}`, icon: CreditCard },
    { label: 'Active Enrollments', value: data.kpis.activeEnrollments, icon: GraduationCap },
    { label: 'Expired Enrollments', value: data.kpis.expiredEnrollments, icon: AlertCircle },
    { label: 'Users / Teachers', value: `${data.kpis.totalUsers} / ${data.kpis.totalTeachers}`, icon: Users },
    { label: 'Students', value: data.kpis.totalStudents, icon: Users },
    { label: 'Active Courses', value: data.kpis.activeCourses, icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Admin Overview</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                  <p className="mt-1 text-2xl font-extrabold">{s.value}</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Completed Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentPayments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No payments yet.</p>
            ) : (
              data.recentPayments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold">{p.payerName}</p>
                    <p className="text-muted-foreground font-mono">{p.receiptNumber}</p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    ৳{Number(p.totalAmount).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentActivity.length === 0 ? (
              <p className="text-xs text-muted-foreground">No activity logged yet.</p>
            ) : (
              data.recentActivity.slice(0, 10).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between border-b border-border/60 pb-2 text-xs last:border-0"
                >
                  <span className="font-mono">{a.actionType}</span>
                  <Badge variant={a.severity === 'critical' ? 'warning' : 'secondary'}>
                    {new Date(a.createdAt).toLocaleDateString()}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
