'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { resetByTokenSchema, type ResetByTokenInput } from '@/lib/validators/auth';
import { useI18n } from '@/i18n/provider';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function ResetPasswordInner() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetByTokenInput>({
    resolver: zodResolver(resetByTokenSchema),
    defaultValues: { token, newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetByTokenInput) => {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/reset-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || t.common.errorGeneric);
        return;
      }
      toast.success('Password updated. Please sign in.');
      router.push('/login');
    } catch {
      setServerError(t.common.networkError);
    }
  };

  return (
    <div
      className="w-full rounded-3xl bg-[var(--tp-surface)] p-7 sm:p-9"
      style={{ boxShadow: 'var(--tp-shadow-auth), var(--tp-ring-subtle)' }}
    >
      <div className="mb-7 space-y-1.5 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--tp-ink)]">
          {t.auth.resetPasswordTitle}
        </h1>
        <p className="text-sm text-[var(--tp-ink-muted)]">{t.auth.resetPasswordSubtitle}</p>
      </div>

      {!token ? (
        <div className="space-y-4 text-center">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            Invalid or missing reset link.
          </p>
          <Link
            href="/forgot-password"
            className="text-sm font-bold text-[var(--tp-cta)] hover:underline"
          >
            {t.auth.forgotPasswordTitle}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
            >
              {serverError}
            </div>
          )}
          <input type="hidden" {...register('token')} />

          <div className="space-y-1.5">
            <Label htmlFor="newPassword" className="text-sm font-semibold text-[var(--tp-ink)]">
              {t.auth.newPasswordLabel}
            </Label>
            <Input
              id="newPassword"
              type="password"
              className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('newPassword')}
            />
            {errors.newPassword && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword" className="text-sm font-semibold text-[var(--tp-ink)]">
              {t.auth.confirmPasswordLabel}
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" size="lg" className="h-12 w-full rounded-full font-bold" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="mr-2 h-4 w-4" />
            )}
            {t.common.confirm}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
