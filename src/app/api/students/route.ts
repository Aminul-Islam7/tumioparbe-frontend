import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { students } from '@/db/schema';
import { requireUser } from '@/lib/auth/rbac';
import { studentSchema } from '@/lib/validators/academy';
import { handleRouteError } from '@/lib/api/errors';

export async function GET() {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const list = await db
    .select()
    .from(students)
    .where(eq(students.parentId, guard.session.user.id))
    .orderBy(desc(students.createdAt));

  return NextResponse.json({ students: list });
}

export async function POST(req: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = studentSchema.parse(body);

    const [created] = await db
      .insert(students)
      .values({
        parentId: guard.session.user.id,
        isSelf: false,
        name: data.name,
        dateOfBirth: data.dateOfBirth || null,
        school: data.school || null,
        currentClass: data.currentClass || null,
        fatherName: data.fatherName || null,
        motherName: data.motherName || null,
        avatarColor: data.avatarColor || 'bubblegum',
      })
      .returning();

    return NextResponse.json({ student: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not add student.');
  }
}
