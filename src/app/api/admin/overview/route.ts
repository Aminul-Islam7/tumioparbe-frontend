import { NextResponse } from 'next/server';
import { desc, eq, gt, lte } from 'drizzle-orm';
import { db } from '@/db';
import { activityLogs, courses, enrollments, payments, students, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';

const DHAKA_TZ = 'Asia/Dhaka';

function getDhakaMonthKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DHAKA_TZ,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

function buildMonthBuckets(count: number, now: Date) {
  const currentKey = getDhakaMonthKey(now);
  const [curYear, curMonth] = currentKey.split('-').map(Number);

  const buckets: Array<{
    monthKey: string;
    label: string;
    fullLabel: string;
    revenue: number;
    paymentsCount: number;
    newEnrollments: number;
    newUsers: number;
    newStudents: number;
  }> = [];

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(curYear, curMonth - 1 - i, 15));
    const monthKey = getDhakaMonthKey(d);
    const label = new Intl.DateTimeFormat('en-US', {
      timeZone: DHAKA_TZ,
      month: 'short',
    }).format(d);
    const fullLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: DHAKA_TZ,
      month: 'short',
      year: 'numeric',
    }).format(d);
    buckets.push({
      monthKey,
      label,
      fullLabel,
      revenue: 0,
      paymentsCount: 0,
      newEnrollments: 0,
      newUsers: 0,
      newStudents: 0,
    });
  }

  return buckets;
}

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const now = new Date();
  const [
    allUsers,
    allStudents,
    allCourses,
    allEnrollments,
    activeEnrollments,
    expiredEnrollments,
    completedPayments,
    recentActivity,
  ] = await Promise.all([
    db.select({ id: users.id, role: users.role, createdAt: users.createdAt }).from(users),
    db.select({ id: students.id, createdAt: students.createdAt }).from(students),
    db.select({ id: courses.id, isActive: courses.isActive }).from(courses),
    db.select({ id: enrollments.id, enrolledAt: enrollments.enrolledAt }).from(enrollments),
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(gt(enrollments.accessEndsAt, now)),
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(lte(enrollments.accessEndsAt, now)),
    db
      .select({
        id: payments.id,
        receiptNumber: payments.receiptNumber,
        payerName: payments.payerName,
        totalAmount: payments.totalAmount,
        purpose: payments.purpose,
        method: payments.method,
        fulfilledAt: payments.fulfilledAt,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .where(eq(payments.status, 'completed'))
      .orderBy(desc(payments.createdAt)),
    db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(30),
  ]);

  const totalRevenue = completedPayments.reduce(
    (sum, p) => sum + (Number(p.totalAmount) || 0),
    0
  );

  const buckets = buildMonthBuckets(12, now);
  const bucketMap = new Map(buckets.map((b) => [b.monthKey, b]));

  for (const p of completedPayments) {
    const key = getDhakaMonthKey(p.fulfilledAt ?? p.createdAt);
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.revenue += Number(p.totalAmount) || 0;
      bucket.paymentsCount += 1;
    }
  }

  for (const e of allEnrollments) {
    const bucket = bucketMap.get(getDhakaMonthKey(e.enrolledAt));
    if (bucket) bucket.newEnrollments += 1;
  }

  for (const u of allUsers) {
    const bucket = bucketMap.get(getDhakaMonthKey(u.createdAt));
    if (bucket) bucket.newUsers += 1;
  }

  for (const s of allStudents) {
    const bucket = bucketMap.get(getDhakaMonthKey(s.createdAt));
    if (bucket) bucket.newStudents += 1;
  }

  return NextResponse.json({
    kpis: {
      totalUsers: allUsers.length,
      totalTeachers: allUsers.filter((u) => u.role === 'teacher').length,
      totalStudents: allStudents.length,
      activeCourses: allCourses.filter((c) => c.isActive).length,
      activeEnrollments: activeEnrollments.length,
      expiredEnrollments: expiredEnrollments.length,
      totalRevenue,
    },
    monthly: buckets,
    recentPayments: completedPayments.slice(0, 10),
    recentActivity,
  });
}
