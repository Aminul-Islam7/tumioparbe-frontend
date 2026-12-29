import { NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { batches, courses, enrollments, students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { calculateRenewalPricing, getEnrollmentAccessState } from '@/lib/payments/pricing';

export async function GET(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const scopeAll = url.searchParams.get('all') === 'true' && guard.session.user.role === 'admin';

  let rows;
  if (scopeAll) {
    rows = await db
      .select({
        enrollment: enrollments,
        student: students,
        course: courses,
        batch: batches,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .innerJoin(batches, eq(enrollments.batchId, batches.id))
      .orderBy(desc(enrollments.enrolledAt));
  } else {
    const userStudents = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.parentId, guard.session.user.id));

    if (userStudents.length === 0) {
      return NextResponse.json({ enrollments: [] });
    }

    rows = await db
      .select({
        enrollment: enrollments,
        student: students,
        course: courses,
        batch: batches,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .innerJoin(batches, eq(enrollments.batchId, batches.id))
      .where(
        inArray(
          enrollments.studentId,
          userStudents.map((s) => s.id)
        )
      )
      .orderBy(desc(enrollments.enrolledAt));
  }

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const accessState = getEnrollmentAccessState(r.enrollment);
      let renewalPreview = null;
      try {
        renewalPreview = await calculateRenewalPricing({ enrollmentId: r.enrollment.id });
      } catch {
        renewalPreview = null;
      }

      return {
        ...r.enrollment,
        student: {
          id: r.student.id,
          name: r.student.name,
          isSelf: r.student.isSelf,
          avatarColor: r.student.avatarColor,
          currentClass: r.student.currentClass,
        },
        course: {
          id: r.course.id,
          slug: r.course.slug,
          name: r.course.name,
          nameBn: r.course.nameBn,
          allowanceDays: r.course.allowanceDays,
        },
        batch: {
          id: r.batch.id,
          name: r.batch.name,
          timingDisplay: r.batch.timingDisplay,
          whatsappGroupLink: accessState.hasAccess ? r.batch.whatsappGroupLink : null,
        },
        accessState,
        renewalPreview,
      };
    })
  );

  return NextResponse.json({ enrollments: enriched });
}
