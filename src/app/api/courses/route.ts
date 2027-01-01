import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batchSchedules, batches, coupons, courses, enrollments } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { courseSchema } from '@/lib/validators/academy';
import { handleRouteError } from '@/lib/api/errors';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const includeAll = url.searchParams.get('all') === 'true';

  const allCourses = includeAll
    ? await db.select().from(courses).orderBy(asc(courses.createdAt))
    : await db
        .select()
        .from(courses)
        .where(eq(courses.isActive, true))
        .orderBy(asc(courses.createdAt));

  const allBatches = await db.select().from(batches).orderBy(asc(batches.createdAt));
  const allSchedules = await db.select().from(batchSchedules);
  const allActiveEnrollments = await db
    .select({ courseId: enrollments.courseId, studentId: enrollments.studentId })
    .from(enrollments)
    .where(eq(enrollments.isActive, true));
  const publicCoupons = await db
    .select()
    .from(coupons)
    .where(eq(coupons.isPublic, true));

  const studentsByCourse = new Map<string, Set<string>>();
  for (const e of allActiveEnrollments) {
    let set = studentsByCourse.get(e.courseId);
    if (!set) {
      set = new Set<string>();
      studentsByCourse.set(e.courseId, set);
    }
    set.add(e.studentId);
  }

  const enriched = allCourses.map((course) => {
    const courseBatches = allBatches
      .filter((b) => b.courseId === course.id && (includeAll || b.isVisible))
      .map((b) => ({
        ...b,
        schedules: allSchedules.filter((s) => s.batchId === b.id && s.isActive),
      }));

    const courseCoupons = publicCoupons.filter(
      (c) =>
        c.isActive &&
        (!c.expiresAt || c.expiresAt.getTime() > Date.now()) &&
        (c.scopeType === 'all' || (c.scopeType === 'course' && c.courseId === course.id))
    );

    const featuredCoupon = course.featuredCouponId
      ? courseCoupons.find((c) => c.id === course.featuredCouponId) ?? null
      : null;

    return {
      ...course,
      batches: courseBatches,
      studentCount: studentsByCourse.get(course.id)?.size ?? 0,
      featuredCoupon,
      publicCoupons: courseCoupons,
    };
  });

  return NextResponse.json({ courses: enriched });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = courseSchema.parse(body);

    const [created] = await db
      .insert(courses)
      .values({
        slug: data.slug,
        name: data.name,
        nameBn: data.nameBn || null,
        description: data.description || '',
        descriptionBn: data.descriptionBn || null,
        admissionFee: data.admissionFee.toFixed(2),
        tuitionFee: data.tuitionFee.toFixed(2),
        allowanceDays: data.allowanceDays,
        annualFeeEnabled: data.annualFeeEnabled,
        annualFeeAmount: data.annualFeeAmount.toFixed(2),
        audienceType: data.audienceType,
        featuredCouponId: data.featuredCouponId || null,
        isActive: data.isActive,
      })
      .returning();

    return NextResponse.json({ course: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not create course.');
  }
}
