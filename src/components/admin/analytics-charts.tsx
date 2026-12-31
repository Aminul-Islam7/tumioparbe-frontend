'use client';

import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';

export interface MonthlyMetric {
  monthKey: string;
  label: string;
  fullLabel: string;
  revenue: number;
  paymentsCount: number;
  newEnrollments: number;
  newUsers: number;
  newStudents: number;
}

type RangeKey = '6m' | '12m';

function computeTrend(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function formatCompactMoney(val: number): string {
  if (val >= 100000) return `৳${(val / 1000).toFixed(0)}k`;
  if (val >= 1000) return `৳${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
  return `৳${val}`;
}

function TrendPill({ value }: { value: number | null }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums',
        up
          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
          : 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
      )}
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? `+${value}%` : `${value}%`}
    </span>
  );
}

export function AdminAnalyticsCharts({ data }: { data: MonthlyMetric[] }) {
  const { locale } = useI18n();
  const [range, setRange] = useState<RangeKey>('6m');

  const visible = useMemo(
    () => (range === '6m' ? data.slice(-6) : data.slice(-12)),
    [data, range]
  );

  const summary = useMemo(() => {
    const sum = (
      key: keyof Pick<
        MonthlyMetric,
        'revenue' | 'paymentsCount' | 'newEnrollments' | 'newUsers' | 'newStudents'
      >
    ) => visible.reduce((acc, row) => acc + row[key], 0);

    const last = data[data.length - 1];
    const prev = data[data.length - 2];

    const totalRevenue = sum('revenue');
    const totalPayments = sum('paymentsCount');
    const avgTicket = totalPayments > 0 ? Math.round(totalRevenue / totalPayments) : 0;

    return {
      totalRevenue,
      totalPayments,
      avgTicket,
      totalEnrollments: sum('newEnrollments'),
      totalUsers: sum('newUsers'),
      totalStudents: sum('newStudents'),
      revenueTrend: last && prev ? computeTrend(last.revenue, prev.revenue) : null,
      enrollmentTrend:
        last && prev ? computeTrend(last.newEnrollments, prev.newEnrollments) : null,
      paymentsTrend:
        last && prev ? computeTrend(last.paymentsCount, prev.paymentsCount) : null,
      growthTrend:
        last && prev
          ? computeTrend(last.newUsers + last.newStudents, prev.newUsers + prev.newStudents)
          : null,
    };
  }, [data, visible]);

  const revenueConfig: ChartConfig = {
    revenue: {
      label: locale === 'bn' ? 'পেমেন্ট (৳)' : 'Revenue (৳)',
      color: '#10B981',
    },
  };

  const enrollmentConfig: ChartConfig = {
    newEnrollments: {
      label: locale === 'bn' ? 'নতুন এনরোলমেন্ট' : 'New Enrollments',
      color: '#0EA5E9',
    },
  };

  const growthConfig: ChartConfig = {
    newUsers: {
      label: locale === 'bn' ? 'নতুন ইউজার' : 'New Users',
      color: '#F97316',
    },
    newStudents: {
      label: locale === 'bn' ? 'নতুন শিক্ষার্থী' : 'New Students',
      color: '#8B5CF6',
    },
  };

  const paymentsCountConfig: ChartConfig = {
    paymentsCount: {
      label: locale === 'bn' ? 'সম্পন্ন ট্রানজেকশন' : 'Payments',
      color: '#E6327C',
    },
  };

  const rangeLabel =
    range === '6m'
      ? locale === 'bn'
        ? 'গত ৬ মাস'
        : 'Last 6 months'
      : locale === 'bn'
        ? 'গত ১২ মাস'
        : 'Last 12 months';

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[var(--tp-ink)]">
            {locale === 'bn' ? 'মাসিক পারফরম্যান্স অ্যানালিটিক্স' : 'Monthly Trends'}
          </h3>
          <p className="text-xs text-[var(--tp-ink-muted)]">{rangeLabel}</p>
        </div>

        <div className="inline-flex rounded-full bg-[var(--tp-surface)] p-1 shadow-[var(--tp-shadow-card)] ring-1 ring-black/5 dark:ring-white/10">
          {(['6m', '12m'] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-bold transition-colors',
                range === key
                  ? 'bg-[var(--tp-cta)] text-white shadow-sm'
                  : 'text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]'
              )}
            >
              {key === '6m' ? '6M' : '12M'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Total Payment Received vs Month */}
        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'মোট প্রাপ্ত পেমেন্ট' : 'Total Payment Received'}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                ৳{summary.totalRevenue.toLocaleString()}
              </p>
            </div>
            <TrendPill value={summary.revenueTrend} />
          </div>

          <ChartContainer config={revenueConfig} className="h-[240px] w-full aspect-auto">
            <AreaChart data={visible} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={formatCompactMoney}
              />
              <ChartTooltip
                cursor={{ stroke: '#10B981', strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.fullLabel ?? '')
                    }
                    valueFormatter={(val) => `৳${Number(val).toLocaleString()}`}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-revenue)"
                strokeWidth={2.75}
                fill="url(#fillRevenue)"
                dot={{ r: 3.5, fill: 'var(--color-revenue)', strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--tp-surface)' }}
              />
            </AreaChart>
          </ChartContainer>
        </div>

        {/* 2. New Enrollments vs Month */}
        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'নতুন এনরোলমেন্ট' : 'New Enrollments'}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                {summary.totalEnrollments.toLocaleString()}
              </p>
            </div>
            <TrendPill value={summary.enrollmentTrend} />
          </div>

          <ChartContainer config={enrollmentConfig} className="h-[240px] w-full aspect-auto">
            <AreaChart data={visible} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="fillEnrollments" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={36}
                allowDecimals={false}
              />
              <ChartTooltip
                cursor={{ stroke: '#0EA5E9', strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.fullLabel ?? '')
                    }
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="newEnrollments"
                stroke="var(--color-newEnrollments)"
                strokeWidth={2.75}
                fill="url(#fillEnrollments)"
                dot={{ r: 3.5, fill: 'var(--color-newEnrollments)', strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--tp-surface)' }}
              />
            </AreaChart>
          </ChartContainer>
        </div>

        {/* 3. Account & Student Growth (Dual Gradient Area) */}
        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'ইউজার ও শিক্ষার্থী বৃদ্ধি' : 'New Users & Students'}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                {summary.totalUsers.toLocaleString()}{' '}
                <span className="text-sm font-semibold text-[var(--tp-ink-muted)]">
                  / {summary.totalStudents.toLocaleString()}
                </span>
              </p>
            </div>
            <TrendPill value={summary.growthTrend} />
          </div>

          <ChartContainer config={growthConfig} className="h-[240px] w-full aspect-auto">
            <AreaChart data={visible} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="fillNewUsers" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F97316" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fillNewStudents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={36}
                allowDecimals={false}
              />
              <ChartTooltip
                cursor={{ strokeDasharray: '4 4' }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.fullLabel ?? '')
                    }
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                type="monotone"
                dataKey="newUsers"
                stroke="var(--color-newUsers)"
                strokeWidth={2.5}
                fill="url(#fillNewUsers)"
                dot={{ r: 3, fill: 'var(--color-newUsers)', strokeWidth: 0 }}
                activeDot={{ r: 5.5, strokeWidth: 2, stroke: 'var(--tp-surface)' }}
              />
              <Area
                type="monotone"
                dataKey="newStudents"
                stroke="var(--color-newStudents)"
                strokeWidth={2.5}
                fill="url(#fillNewStudents)"
                dot={{ r: 3, fill: 'var(--color-newStudents)', strokeWidth: 0 }}
                activeDot={{ r: 5.5, strokeWidth: 2, stroke: 'var(--tp-surface)' }}
              />
            </AreaChart>
          </ChartContainer>
        </div>

        {/* 4. Completed Transactions Count vs Month */}
        <div className="tp-surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'সম্পন্ন ট্রানজেকশন' : 'Completed Transactions'}
              </p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">
                  {summary.totalPayments.toLocaleString()}
                </p>
                {summary.avgTicket > 0 && (
                  <span className="text-xs font-semibold text-[var(--tp-ink-muted)]">
                    {locale === 'bn'
                      ? `গড় ৳${summary.avgTicket.toLocaleString()}`
                      : `avg ৳${summary.avgTicket.toLocaleString()}`}
                  </span>
                )}
              </div>
            </div>
            <TrendPill value={summary.paymentsTrend} />
          </div>

          <ChartContainer config={paymentsCountConfig} className="h-[240px] w-full aspect-auto">
            <AreaChart data={visible} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="fillPaymentsCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E6327C" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#E6327C" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={36}
                allowDecimals={false}
              />
              <ChartTooltip
                cursor={{ stroke: '#E6327C', strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.fullLabel ?? '')
                    }
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="paymentsCount"
                stroke="var(--color-paymentsCount)"
                strokeWidth={2.75}
                fill="url(#fillPaymentsCount)"
                dot={{ r: 3.5, fill: 'var(--color-paymentsCount)', strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--tp-surface)' }}
              />
            </AreaChart>
          </ChartContainer>
        </div>
      </div>
    </section>
  );
}
