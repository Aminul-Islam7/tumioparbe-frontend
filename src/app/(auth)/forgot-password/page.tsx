'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { forgotPasswordResetSchema, type ForgotPasswordResetInput } from '@/lib/validators/auth';
import { useI18n } from '@/i18n/provider';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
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
      if (data.devOtp) setDevOtpHint(String(data.devOtp));
      toast.success(t.auth.otpSentHint);
    } catch {
      setServerError(t.common.networkError);
    } finally {
      setSendingOtp(false);
    }
  };

  const onSubmit = async (values: ForgotPasswordResetInput) => {
    setServerError(null);
    try {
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
      toast.success(
        locale === 'bn'
          ? 'পাসওয়ার্ড পরিবর্তন সফল হয়েছে। এখন লগ-ইন করুন।'
          : 'Password updated. Please sign in.'
      );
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
          {t.auth.forgotPasswordTitle}
        </h1>
        <p className="text-sm text-[var(--tp-ink-muted)]">{t.auth.forgotPasswordSubtitle}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
          >
            {serverError}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="phone" className="text-sm font-semibold text-[var(--tp-ink)]">
            {t.auth.phoneLabel}
          </Label>
          <div className="flex gap-2">
            <Input
              id="phone"
              type="tel"
              placeholder="01XXXXXXXXX"
              className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('phone')}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleSendOtp}
              disabled={sendingOtp || cooldown > 0}
              className="h-11 shrink-0 rounded-full px-5 font-semibold"
            >
              {sendingOtp ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : cooldown > 0 ? (
                `${cooldown}s`
              ) : (
                t.auth.sendOtp
              )}
            </Button>
          </div>
          {errors.phone && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {errors.phone.message}
            </p>
          )}
        </div>

        {otpSent && (
          <>
            <div className="flex items-start gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p>{t.auth.otpSentHint}</p>
                {devOtpHint && (
                  <p className="mt-0.5 font-mono text-[11px] opacity-80">
                    Dev Mode OTP: <strong className="select-all">{devOtpHint}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="otpCode" className="text-sm font-semibold text-[var(--tp-ink)]">
                {t.auth.otpLabel}
              </Label>
              <Input
                id="otpCode"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 font-mono tracking-widest focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                {...register('otpCode')}
              />
              {errors.otpCode && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.otpCode.message}
                </p>
              )}
            </div>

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
          </>
        )}
      </form>

      <div className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-[var(--tp-ink-muted)] dark:border-slate-800/80">
        <Link href="/login" className="font-bold text-[var(--tp-cta)] hover:underline">
          {t.common.back} — {t.auth.signIn}
        </Link>
      </div>
    </div>
  );
}
