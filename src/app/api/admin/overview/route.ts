import { NextResponse } from 'next/server';
import { desc, eq, gt, lte } from 'drizzle-orm';
import { db } from '@/db';
import { activityLogs, courses, enrollments, payments, students, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const now = new Date();
  const [
    allUsers,
    allStudents,
    allCourses,
    activeEnrollments,
    expiredEnrollments,
    completedPayments,
    recentActivity,
  ] = await Promise.all([
    db.select({ id: users.id, role: users.role }).from(users),
    db.select({ id: students.id }).from(students),
    db.select({ id: courses.id, isActive: courses.isActive }).from(courses),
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
        createdAt: payments.createdAt,
      })
      .from(payments)
      .where(eq(payments.status, 'completed'))
      .orderBy(desc(payments.createdAt))
      .limit(100),
    db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(30),
  ]);

  const totalRevenue = completedPayments.reduce(
    (sum, p) => sum + (Number(p.totalAmount) || 0),
    0
  );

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
    recentPayments: completedPayments.slice(0, 10),
    recentActivity,
  });
}
