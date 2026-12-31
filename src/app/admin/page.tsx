'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CreditCard,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  MessageSquare,
  Users,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';
import {
  AdminAnalyticsCharts,
  type MonthlyMetric,
} from '@/components/admin/analytics-charts';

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
  monthly: MonthlyMetric[];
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
  const { locale } = useI18n();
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
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="tp-surface-card rounded-3xl p-8 text-center text-sm text-red-600">
        Administrator access required to view this console.
      </div>
    );
  }

  const stats = [
    {
      label: locale === 'bn' ? 'সক্রিয় কোর্স' : 'Active Courses',
      value: data.kpis.activeCourses,
      sub: locale === 'bn' ? 'চলমান কোর্সসমূহ' : 'Courses in system',
      icon: BookOpen,
      iconBg: 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]',
      ring: 'ring-sky-500/20',
    },
    {
      label: locale === 'bn' ? 'মোট শিক্ষার্থী' : 'Total Students',
      value: data.kpis.totalStudents,
      sub: `${data.kpis.activeEnrollments} active enrollments`,
      icon: GraduationCap,
      iconBg: 'bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]',
      ring: 'ring-purple-500/20',
    },
    {
      label: locale === 'bn' ? 'মোট ইউজার' : 'Users',
      value: data.kpis.totalUsers,
      sub: `${data.kpis.totalTeachers} teacher(s)`,
      icon: Users,
      iconBg: 'bg-[var(--tp-payment-soft)] text-[var(--tp-payment-accent)]',
      ring: 'ring-orange-500/20',
    },
    {
      label: locale === 'bn' ? 'মোট আয়' : 'Completed Revenue',
      value: `৳${data.kpis.totalRevenue.toLocaleString()}`,
      sub: `${data.kpis.expiredEnrollments} expired access`,
      icon: CreditCard,
      iconBg: 'bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)]',
      ring: 'ring-emerald-500/20',
    },
  ];

  const quickActions = [
    {
      href: '/admin/courses',
      label: locale === 'bn' ? 'কোর্স' : 'Courses',
      icon: BookOpen,
      bg: 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]',
    },
    {
      href: '/admin/students',
      label: locale === 'bn' ? 'শিক্ষার্থী' : 'Students',
      icon: GraduationCap,
      bg: 'bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]',
    },
    {
      href: '/admin/payments',
      label: locale === 'bn' ? 'পেমেন্ট' : 'Payments',
      icon: CreditCard,
      bg: 'bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)]',
    },
    {
      href: '/admin/users',
      label: locale === 'bn' ? 'ইউজার' : 'Users',
      icon: Users,
      bg: 'bg-[var(--tp-payment-soft)] text-[var(--tp-payment-accent)]',
    },
    {
      href: '/admin/resources',
      label: locale === 'bn' ? 'রিসোর্স' : 'Resources',
      icon: FolderOpen,
      bg: 'bg-[var(--tp-resource-soft)] text-[var(--tp-resource-accent)]',
    },
    {
      href: '/admin/forms',
      label: locale === 'bn' ? 'ফর্ম ও ইভেন্ট' : 'Forms',
      icon: FileSpreadsheet,
      bg: 'bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)]',
    },
    {
      href: '/admin/sms',
      label: locale === 'bn' ? 'SMS' : 'SMS',
      icon: MessageSquare,
      bg: 'bg-[var(--tp-sms-soft)] text-[var(--tp-sms-accent)]',
    },
    {
      href: '/admin/activity',
      label: locale === 'bn' ? 'অ্যাক্টিভিটি' : 'Activity',
      icon: Activity,
      bg: 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Gradient Welcome Banner (matches old Admin Overview) */}
      <div
        className="rounded-3xl p-6 sm:p-7"
        style={{
          background: 'var(--tp-admin-banner)',
          boxShadow: 'var(--tp-shadow-card), var(--tp-ring-subtle)',
        }}
      >
        <h2 className="text-xl font-extrabold tracking-tight text-[var(--tp-ink)] sm:text-2xl">
          {locale === 'bn' ? 'অ্যাডমিন ড্যাশবোর্ডে স্বাগতম' : 'Welcome to Admin Dashboard'}
        </h2>
        <p className="mt-1 text-sm text-[var(--tp-ink-muted)]">
          {locale === 'bn'
            ? 'কোর্স, ব্যাচ, শিক্ষার্থী, পেমেন্ট, রিসোর্স ও সেটিংস এক জায়গা থেকেই পরিচালনা করুন।'
            : 'Manage courses, batches, students, subscriptions, payments, resources, and more.'}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className={`tp-surface-card rounded-3xl p-5 ring-1 ${s.ring}`}
            >
              <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${s.iconBg}`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-3xl font-extrabold tabular-nums text-[var(--tp-ink)]">{s.value}</p>
              <p className="mt-1 text-sm font-bold text-[var(--tp-ink)]">{s.label}</p>
              <p className="text-xs text-[var(--tp-ink-muted)]">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Monthly Line Charts */}
      {data.monthly && data.monthly.length > 0 && (
        <AdminAnalyticsCharts data={data.monthly} />
      )}

      {/* Quick Actions */}
      <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-extrabold text-[var(--tp-ink)]">
          {locale === 'bn' ? 'কুইক অ্যাকশন' : 'Quick Actions'}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className={`flex flex-col items-center justify-center gap-2 rounded-2xl p-4 text-xs font-bold transition-transform hover:-translate-y-0.5 ${a.bg}`}
              >
                <Icon className="h-5 w-5" />
                <span>{a.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {data.kpis.expiredEnrollments > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 px-5 py-3.5 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{data.kpis.expiredEnrollments}</strong> enrollment(s) currently have expired
              classroom access.
            </span>
          </div>
          <Link
            href="/admin/enrollments"
            className="text-xs font-bold underline underline-offset-2"
          >
            Review Enrollments
          </Link>
        </div>
      )}

      {/* Recent Payments & Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[var(--tp-ink)]">
              Recent Completed Payments
            </h3>
            <Link
              href="/admin/payments"
              className="text-xs font-bold text-[var(--tp-cta)] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.recentPayments.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--tp-ink-muted)]">
                No completed payments yet.
              </p>
            ) : (
              data.recentPayments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--tp-ink)]">{p.payerName}</p>
                    <p className="font-mono text-[var(--tp-ink-muted)]">{p.receiptNumber}</p>
                  </div>
                  <span className="font-mono text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    ৳{Number(p.totalAmount).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--tp-ink)]">
              <Activity className="h-4 w-4 text-[var(--tp-cta)]" /> Recent Activity
            </h3>
            <Link
              href="/admin/activity"
              className="text-xs font-bold text-[var(--tp-cta)] hover:underline"
            >
              View log
            </Link>
          </div>
          <div className="space-y-2">
            {data.recentActivity.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--tp-ink-muted)]">
                No activity logged yet.
              </p>
            ) : (
              data.recentActivity.slice(0, 8).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--tp-surface-subtle)] px-3.5 py-2 text-xs"
                >
                  <span className="font-mono text-[var(--tp-ink)]">{a.actionType}</span>
                  <Badge variant={a.severity === 'critical' ? 'warning' : 'secondary'}>
                    {new Date(a.createdAt).toLocaleDateString()}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
