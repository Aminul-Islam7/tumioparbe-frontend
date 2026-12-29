import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { eventTickets, formSubmissions, forms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { apiError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;

  const [row] = await db
    .select({
      ticket: eventTickets,
      submission: formSubmissions,
      form: forms,
    })
    .from(eventTickets)
    .innerJoin(formSubmissions, eq(eventTickets.submissionId, formSubmissions.id))
    .innerJoin(forms, eq(eventTickets.formId, forms.id))
    .where(eq(eventTickets.ticketCode, code))
    .limit(1);

  if (!row) return apiError('Ticket not found.', 404);

  return NextResponse.json({
    ticket: {
      ticketCode: row.ticket.ticketCode,
      respondentName: row.ticket.attendeeName,
      respondentPhone: row.ticket.attendeePhone || '',
      status: row.submission.status,
      checkedInAt: row.ticket.checkedInAt,
      eventTitle: row.form.title,
      eventTitleBn: row.form.titleBn,
      eventDateTime: row.form.eventDateTime,
      eventLocationOrLink: row.form.eventLocationOrLink,
    },
  });
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { code } = await context.params;
  const now = new Date();

  const [updated] = await db
    .update(eventTickets)
    .set({ checkedInAt: now, checkedInByUserId: guard.session.user.id })
    .where(eq(eventTickets.ticketCode, code))
    .returning({ id: eventTickets.id, checkedInAt: eventTickets.checkedInAt });

  if (!updated) return apiError('Ticket not found.', 404);
  return NextResponse.json({ success: true, checkedInAt: updated.checkedInAt });
}
