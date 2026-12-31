import { NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { courses, enrollments, paymentItems, payments, students } from '@/db/schema';
import { requireAdmin, requireUser } from '@/lib/auth/rbac';
import { manualPaymentSchema } from '@/lib/validators/academy';
import { fulfillPayment, generateReceiptNumber } from '@/lib/payments/fulfillment';
import { handleRouteError } from '@/lib/api/errors';

export async function GET(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const all = url.searchParams.get('all') === 'true' && guard.session.user.role === 'admin';

  const paymentRows = all
    ? await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200)
    : await db
        .select()
        .from(payments)
        .where(eq(payments.userId, guard.session.user.id))
        .orderBy(desc(payments.createdAt))
        .limit(100);

  if (paymentRows.length === 0) {
    return NextResponse.json({ payments: [] });
  }

  const items = await db
    .select()
    .from(paymentItems)
    .where(
      inArray(
        paymentItems.paymentId,
        paymentRows.map((p) => p.id)
      )
    );

  // Resolve student and course names from intentPayload (studentId/courseId or enrollmentId)
  const studentIds = new Set<string>();
  const courseIds = new Set<string>();
  const enrollmentIds = new Set<string>();
  for (const p of paymentRows) {
    const payload = p.intentPayload as Record<string, unknown> | null;
    if (payload && typeof payload.studentId === 'string') studentIds.add(payload.studentId);
    if (payload && typeof payload.courseId === 'string') courseIds.add(payload.courseId);
    if (payload && typeof payload.enrollmentId === 'string') enrollmentIds.add(payload.enrollmentId);
  }

  const enrollmentMap = new Map<string, { studentId: string; courseId: string }>();
  if (enrollmentIds.size > 0) {
    const enrRows = await db
      .select({ id: enrollments.id, studentId: enrollments.studentId, courseId: enrollments.courseId })
      .from(enrollments)
      .where(inArray(enrollments.id, Array.from(enrollmentIds)));
    for (const e of enrRows) {
      enrollmentMap.set(e.id, { studentId: e.studentId, courseId: e.courseId });
      studentIds.add(e.studentId);
      courseIds.add(e.courseId);
    }
  }

  const [stuRows, courseRows] = await Promise.all([
    studentIds.size > 0
      ? db
          .select({ id: students.id, name: students.name })
          .from(students)
          .where(inArray(students.id, Array.from(studentIds)))
      : Promise.resolve([]),
    courseIds.size > 0
      ? db
          .select({ id: courses.id, name: courses.name })
          .from(courses)
          .where(inArray(courses.id, Array.from(courseIds)))
      : Promise.resolve([]),
  ]);

  const studentNameMap = new Map(stuRows.map((s) => [s.id, s.name]));
  const courseNameMap = new Map(courseRows.map((c) => [c.id, c.name]));

  const enriched = paymentRows.map((p) => {
    const payload = p.intentPayload as Record<string, unknown> | null;
    const directStudentId = payload && typeof payload.studentId === 'string' ? payload.studentId : null;
    const directCourseId = payload && typeof payload.courseId === 'string' ? payload.courseId : null;
    const enrId = payload && typeof payload.enrollmentId === 'string' ? payload.enrollmentId : null;
    const enr = enrId ? enrollmentMap.get(enrId) : undefined;
    const resolvedStudentId = directStudentId || enr?.studentId || null;
    const resolvedCourseId = directCourseId || enr?.courseId || null;
    const studentName = resolvedStudentId ? studentNameMap.get(resolvedStudentId) ?? null : null;
    const courseName = resolvedCourseId ? courseNameMap.get(resolvedCourseId) ?? null : null;

    return {
      ...p,
      studentName,
      courseName,
      items: items.filter((i) => i.paymentId === p.id),
    };
  });

  return NextResponse.json({ payments: enriched });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = manualPaymentSchema.parse(body);

    const receiptNumber = generateReceiptNumber();
    const [created] = await db
      .insert(payments)
      .values({
        receiptNumber,
        userId: data.userId || null,
        payerName: data.payerName,
        payerPhone: data.payerPhone,
        payerEmail: data.payerEmail || null,
        purpose: data.purpose,
        method: data.method,
        status: 'completed',
        subtotalAmount: data.amount.toFixed(2),
        discountAmount: '0.00',
        totalAmount: data.amount.toFixed(2),
        merchantInvoiceNumber: receiptNumber,
        intentPayload: data.intentPayload || {},
        customNote: data.customNote || null,
        recordedByAdminId: guard.session.user.id,
      })
      .returning();

    await db.insert(paymentItems).values({
      paymentId: created.id,
      itemType:
        data.purpose === 'custom_payment'
          ? 'custom_fee'
          : data.purpose === 'membership'
            ? 'membership_fee'
            : data.purpose === 'form_submission'
              ? 'event_fee'
              : 'tuition_allowance',
      label: data.customNote || `Manual Payment (${data.purpose.replace('_', ' ')})`,
      labelBn: data.customNote || 'ম্যানুয়াল পেমেন্ট',
      amount: data.amount.toFixed(2),
    });

    await fulfillPayment(created.id, guard.session.user.id);

    return NextResponse.json({ payment: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not record manual payment.');
  }
}
