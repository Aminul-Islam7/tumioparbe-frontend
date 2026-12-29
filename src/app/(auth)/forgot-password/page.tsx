'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { forgotPasswordResetSchema, type ForgotPasswordResetInput } from '@/lib/validators/auth';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordResetInput>({
    resolver: zodResolver(forgotPasswordResetSchema),
    defaultValues: { phone: '', otpCode: '', newPassword: '', confirmPassword: '' },
  });

  const phoneValue = watch('phone');

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setServerError(null);
    setSendingOtp(true);
    try {
      const res = await fetch('/api/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneValue, purpose: 'password_reset' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || t.common.errorGeneric);
        return;
      }
      setOtpSent(true);
      setCooldown(60);
      toast.success(t.auth.otpSentHint);
    } catch {
      setServerError(t.common.networkError);
    } finally {
      setSendingOtp(false);
    }
  };

  const onSubmit = async (values: ForgotPasswordResetInput) => {
    setServerError(null);
    const res = await fetch('/api/auth/forgot-password', {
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
          <CardTitle className="text-2xl font-extrabold">{t.auth.forgotPasswordTitle}</CardTitle>
          <CardDescription>{t.auth.forgotPasswordSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="phone">{t.auth.phoneLabel}</Label>
              <div className="flex gap-2">
                <Input
                  id="phone"
                  type="tel"
                  placeholder={t.auth.phonePlaceholder}
                  {...register('phone')}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || cooldown > 0}
                  className="shrink-0"
                >
                  {sendingOtp ? <Loader2 className="h-4 w-4 animate-spin" /> : cooldown > 0 ? `${cooldown}s` : t.auth.sendOtp}
                </Button>
              </div>
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>

            {otpSent && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="otpCode">{t.auth.otpLabel}</Label>
                  <Input id="otpCode" inputMode="numeric" maxLength={6} {...register('otpCode')} />
                  {errors.otpCode && (
                    <p className="text-xs text-destructive">{errors.otpCode.message}</p>
                  )}
                </div>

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
              </>
            )}
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            <Link href="/login" className="font-semibold text-primary hover:underline">
              {t.common.back} — {t.auth.signIn}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
