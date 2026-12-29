import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { formFields, forms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/rbac';
import { handleRouteError } from '@/lib/api/errors';

const createFormSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(200),
  titleBn: z.string().trim().max(200).optional().or(z.literal('')),
  description: z.string().trim().max(3000).optional().or(z.literal('')),
  formType: z.enum(['event', 'one_time_class', 'registration', 'survey']).default('event'),
  authMode: z.enum(['public', 'optional', 'required']).default('public'),
  isPaid: z.boolean().default(false),
  feeAmount: z.coerce.number().min(0).default(0),
  ticketingEnabled: z.boolean().default(false),
  eventDateTime: z.string().nullable().optional(),
  eventLocationOrLink: z.string().trim().max(300).optional().or(z.literal('')),
  maxSubmissions: z.coerce.number().int().positive().nullable().optional(),
  fields: z.array(
    z.object({
      fieldKey: z.string().trim().min(1).max(60),
      label: z.string().trim().min(1).max(150),
      labelBn: z.string().trim().max(150).optional(),
      helpText: z.string().trim().max(300).optional(),
      fieldType: z.enum([
        'short_text',
        'long_text',
        'number',
        'phone',
        'email',
        'select',
        'multi_select',
        'radio',
        'checkbox',
        'date',
        'time',
        'file_upload',
        'section_header',
      ]),
      isRequired: z.boolean().default(false),
      options: z
        .array(z.object({ value: z.string(), label: z.string(), labelBn: z.string().optional() }))
        .optional(),
    })
  ),
});

export async function GET() {
  const list = await db
    .select()
    .from(forms)
    .where(eq(forms.isActive, true))
    .orderBy(desc(forms.createdAt));

  return NextResponse.json({ forms: list });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const data = createFormSchema.parse(body);

    const [created] = await db
      .insert(forms)
      .values({
        slug: data.slug,
        title: data.title,
        titleBn: data.titleBn || null,
        description: data.description || null,
        formType: data.formType,
        authMode: data.authMode,
        isPaid: data.isPaid,
        feeAmount: data.feeAmount.toFixed(2),
        ticketingEnabled: data.ticketingEnabled,
        eventDateTime: data.eventDateTime ? new Date(data.eventDateTime) : null,
        eventLocationOrLink: data.eventLocationOrLink || null,
        maxSubmissions: data.maxSubmissions ?? null,
        createdByUserId: guard.session.user.id,
      })
      .returning();

    if (data.fields.length > 0) {
      await db.insert(formFields).values(
        data.fields.map((f, idx) => ({
          formId: created.id,
          fieldKey: f.fieldKey,
          label: f.label,
          labelBn: f.labelBn || null,
          helpText: f.helpText || null,
          fieldType: f.fieldType,
          isRequired: f.isRequired,
          options: f.options ?? null,
          sortOrder: idx,
        }))
      );
    }

    return NextResponse.json({ form: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err, 'Could not create form.');
  }
}
