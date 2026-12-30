import { NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  announcements,
  batches,
  courses,
  enrollments,
  resourceGrants,
  resources,
  resourceStudentSnapshots,
  students,
} from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { getEnrollmentAccessState } from '@/lib/payments/pricing';

export async function GET() {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const userStudents = await db
    .select()
    .from(students)
    .where(eq(students.parentId, guard.session.user.id))
    .orderBy(desc(students.createdAt));

  if (userStudents.length === 0) {
    return NextResponse.json({
      summary: {
        childrenCount: 0,
        activeCount: 0,
        expiredCount: 0,
      },
      children: [],
      enrollments: [],
    });
  }

  const studentIds = userStudents.map((s) => s.id);
  const rows = await db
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
    .where(inArray(enrollments.studentId, studentIds))
    .orderBy(desc(enrollments.enrolledAt));

  const courseIds = Array.from(new Set(rows.map((r) => r.course.id)));

  const [allAnnouncements, allResources, allGrants, allSnapshots] =
    courseIds.length > 0
      ? await Promise.all([
          db
            .select({
              id: announcements.id,
              courseId: announcements.courseId,
              batchId: announcements.batchId,
              title: announcements.title,
              body: announcements.body,
              isPinned: announcements.isPinned,
              createdAt: announcements.createdAt,
            })
            .from(announcements)
            .where(inArray(announcements.courseId, courseIds))
            .orderBy(desc(announcements.isPinned), desc(announcements.createdAt)),
          db
            .select({
              id: resources.id,
              courseId: resources.courseId,
              title: resources.title,
              enrollmentScopeMode: resources.enrollmentScopeMode,
              publishedAt: resources.publishedAt,
            })
            .from(resources)
            .where(inArray(resources.courseId, courseIds))
            .orderBy(desc(resources.publishedAt)),
          db
            .select()
            .from(resourceGrants)
            .where(eq(resourceGrants.isRevoked, false)),
          db
            .select()
            .from(resourceStudentSnapshots)
            .where(inArray(resourceStudentSnapshots.studentId, studentIds)),
        ])
      : [[], [], [], []];

  const enriched = rows.map((r) => {
    const accessState = getEnrollmentAccessState(r.enrollment);

    const latestAnnouncements = accessState.hasAccess
      ? allAnnouncements
          .filter((a) => a.courseId === r.course.id && (a.batchId === null || a.batchId === r.batch.id))
          .slice(0, 2)
      : [];

    const latestResources = accessState.hasAccess
      ? allResources
          .filter((res) => res.courseId === r.course.id)
          .map((res) => {
            if (res.enrollmentScopeMode === 'snapshot_current') {
              const snap = allSnapshots.find(
                (s) => s.resourceId === res.id && s.studentId === r.student.id && !s.isRevoked
              );
              if (!snap) return null;
              return { id: res.id, title: res.title, effectiveAt: snap.grantedAt };
            }
            const grant = allGrants.find(
              (g) =>
                g.resourceId === res.id &&
                ((g.targetType === 'course' && g.courseId === r.course.id) ||
                  (g.targetType === 'batch' && g.batchId === r.batch.id) ||
                  (g.targetType === 'student' && g.studentId === r.student.id))
            );
            if (!grant) return null;
            const effectiveAt =
              grant.grantedAt.getTime() > r.enrollment.enrolledAt.getTime()
                ? grant.grantedAt
                : r.enrollment.enrolledAt;
            return { id: res.id, title: res.title, effectiveAt };
          })
          .filter((x): x is { id: string; title: string; effectiveAt: Date } => x !== null)
          .sort((a, b) => new Date(b.effectiveAt).getTime() - new Date(a.effectiveAt).getTime())
          .slice(0, 2)
      : [];

    return {
      id: r.enrollment.id,
      student: { id: r.student.id, name: r.student.name, isSelf: r.student.isSelf },
      course: {
        id: r.course.id,
        slug: r.course.slug,
        name: r.course.name,
        nameBn: r.course.nameBn,
      },
      batch: {
        id: r.batch.id,
        name: r.batch.name,
        timingDisplay: r.batch.timingDisplay,
      },
      accessState,
      latestAnnouncements,
      latestResources,
    };
  });

  const activeCount = enriched.filter((e) => e.accessState.hasAccess).length;
  const expiredCount = enriched.filter((e) => !e.accessState.hasAccess).length;

  const childProfiles = userStudents.filter((s) => !s.isSelf);
  const displayedChildren = childProfiles.length > 0 ? childProfiles : userStudents;

  return NextResponse.json({
    summary: {
      childrenCount: displayedChildren.length,
      activeCount,
      expiredCount,
    },
    children: displayedChildren.map((s) => ({
      id: s.id,
      name: s.name,
      isSelf: s.isSelf,
    })),
    enrollments: enriched,
  });
}
