import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

/**
 * End-user error hygiene: never expose stack traces, SQL errors, or env details.
 */
export function apiError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
) {
  return NextResponse.json(
    {
      error: message,
      ...extra,
    },
    { status }
  );
}

export function handleRouteError(err: unknown, fallbackMessage = 'Something went wrong. Please try again.') {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return apiError(firstIssue?.message || 'Please check the entered information.', 400, {
      fieldErrors: err.flatten().fieldErrors,
    });
  }

  console.error('[API Error]', err);
  return apiError(fallbackMessage, 500);
}
