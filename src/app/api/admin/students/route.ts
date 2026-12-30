import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { batches, courses, enrollments, students, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';

export async function GET(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const courseId = url.searchParams.get('courseId') || '';
  const status = url.searchParams.get('status') || 'all';
  const minAge = url.searchParams.get('minAge') ? Number(url.searchParams.get('minAge')) : null;
  const maxAge = url.searchParams.get('maxAge') ? Number(url.searchParams.get('maxAge')) : null;

  const [allStudents, allEnrollments] = await Promise.all([
    db
      .select({
        student: students,
        parent: {
          id: users.id,
          name: users.name,
          phone: users.phone,
          district: users.district,
          facebookProfile: users.facebookProfile,
        },
      })
      .from(students)
      .innerJoin(users, eq(students.parentId, users.id))
      .orderBy(desc(students.createdAt)),
    db
      .select({
        id: enrollments.id,
        studentId: enrollments.studentId,
        courseId: enrollments.courseId,
        batchId: enrollments.batchId,
        isActive: enrollments.isActive,
        accessEndsAt: enrollments.accessEndsAt,
        courseName: courses.name,
        batchName: batches.name,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .innerJoin(batches, eq(enrollments.batchId, batches.id)),
  ]);

  const nowYear = new Date().getFullYear();

  const rows = allStudents
    .map(({ student, parent }) => {
      const studentEnrollments = allEnrollments.filter((e) => e.studentId === student.id);
      const activeEnrollments = studentEnrollments.filter((e) => e.isActive);
      const age = student.dateOfBirth
        ? nowYear - new Date(student.dateOfBirth).getFullYear()
        : null;

      return {
        ...student,
        age,
        parent,
        enrollments: activeEnrollments,
        totalEnrollments: studentEnrollments.length,
      };
    })
    .filter((row) => {
      if (q) {
        const hay = [
          row.name,
          row.parent.name,
          row.parent.phone,
          row.parent.district || '',
          row.school || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (courseId && !row.enrollments.some((e) => e.courseId === courseId)) return false;
      if (status === 'enrolled' && row.enrollments.length === 0) return false;
      if (status === 'unenrolled' && row.enrollments.length > 0) return false;
      if (minAge !== null && (row.age === null || row.age < minAge)) return false;
      if (maxAge !== null && (row.age === null || row.age > maxAge)) return false;
      return true;
    });

  return NextResponse.json({ students: rows });
}
