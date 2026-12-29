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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  };

  return (
    <div className="container mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center justify-center px-4 py-10">
      <Card className="w-full shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-extrabold">{t.auth.resetPasswordTitle}</CardTitle>
          <CardDescription>{t.auth.resetPasswordSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          {!token ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-destructive">Invalid or missing reset link.</p>
              <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
                {t.auth.forgotPasswordTitle}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {serverError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                  {serverError}
                </div>
              )}
              <input type="hidden" {...register('token')} />

              <div className="space-y-1.5">
                <Label htmlFor="newPassword">{t.auth.newPasswordLabel}</Label>
                <Input id="newPassword" type="password" {...register('newPassword')} />
                {errors.newPassword && (
                  <p className="text-xs text-destructive">{errors.newPassword.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">{t.auth.confirmPasswordLabel}</Label>
                <Input id="confirmPassword" type="password" {...register('confirmPassword')} />
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="mr-2 h-4 w-4" />
                )}
                {t.common.confirm}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
