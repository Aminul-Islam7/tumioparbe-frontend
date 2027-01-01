'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Laptop, Loader2, LogIn, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { loginSchema, type LoginInput } from '@/lib/validators/auth';
import { sanitizeNextPath } from '@/lib/security';
import { useI18n } from '@/i18n/provider';
import { useAuth } from '@/hooks/use-auth';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ConflictDevice {
  id: string;
  deviceLabel: string;
  lastActiveAt: string;
}

function LoginFormInner() {
  const { t, locale } = useI18n();
  const { setUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = sanitizeNextPath(searchParams.get('next'));
  const courseParam = searchParams.get('course');

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [deviceConflict, setDeviceConflict] = useState<{
    open: boolean;
    maxDevices: number;
    devices: ConflictDevice[];
    pendingValues: LoginInput | null;
  }>({ open: false, maxDevices: 2, devices: [], pendingValues: null });
  const [forcing, setForcing] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: { phone: '', password: '', forceLogoutOthers: false },
  });

  const redirectAfterLogin = (role: string) => {
    if (courseParam) {
      router.push(`/dashboard/enroll?course=${encodeURIComponent(courseParam)}`);
    } else if (nextParam) {
      router.push(nextParam);
    } else if (role === 'admin') {
      router.push('/admin');
    } else if (role === 'teacher') {
      router.push('/teacher');
    } else {
      router.push('/dashboard');
    }
    router.refresh();
  };

  const submitLogin = async (values: LoginInput, forceLogoutOthers = false) => {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, forceLogoutOthers }),
      });

      const data = await res.json();

      if (res.status === 409 && data.code === 'DEVICE_LIMIT_EXCEEDED') {
        setDeviceConflict({
          open: true,
          maxDevices: data.maxDevices ?? 2,
          devices: data.activeDevices ?? [],
          pendingValues: values,
        });
        return;
      }

      if (!res.ok) {
        setServerError(data.error || t.common.errorGeneric);
        return;
      }

      if (data.user) {
        setUser(data.user);
      }
      toast.success(t.dashboard.welcome);
      redirectAfterLogin(data.user?.role || 'user');
    } catch {
      setServerError(t.common.networkError);
    }
  };

  const handleForceSignIn = async () => {
    if (!deviceConflict.pendingValues) return;
    setForcing(true);
    try {
      await submitLogin(deviceConflict.pendingValues, true);
      setDeviceConflict((prev) => ({ ...prev, open: false }));
    } finally {
      setForcing(false);
    }
  };

  return (
    <>
      <div
        className="w-full rounded-3xl bg-[var(--tp-surface)] p-7 sm:p-9"
        style={{ boxShadow: 'var(--tp-shadow-auth), var(--tp-ring-subtle)' }}
      >
        <div className="mb-7 space-y-1.5 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--tp-ink)] sm:text-[28px]">
            {locale === 'bn' ? 'স্বাগতম!' : t.auth.loginTitle}
          </h1>
          <p className="text-sm text-[var(--tp-ink-muted)]">
            {locale === 'bn'
              ? 'আপনার ফোন নম্বর ও পাসওয়ার্ড দিয়ে লগ-ইন করুন'
              : t.auth.loginSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit((v) => submitLogin(v, false))} className="space-y-5">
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
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              aria-invalid={Boolean(errors.phone)}
              className="h-12 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 text-[15px] focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('phone')}
            />
            {errors.phone && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.phone.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-semibold text-[var(--tp-ink)]">
                {t.auth.passwordLabel}
              </Label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[var(--tp-course-accent)] hover:underline"
              >
                {t.auth.forgotPassword}
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder={t.auth.passwordPlaceholder}
                aria-invalid={Boolean(errors.password)}
                className="h-12 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent pl-4 pr-11 text-[15px] focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)] transition-colors"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" size="lg" className="mt-2 h-12 w-full rounded-full text-[15px] font-bold" disabled={isSubmitting || !isValid}>
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="mr-2 h-4 w-4" />
            )}
            {locale === 'bn' ? 'লগ-ইন করুন' : t.auth.signIn}
          </Button>
        </form>

        <div className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-[var(--tp-ink-muted)] dark:border-slate-800/80">
          {t.auth.dontHaveAccount}{' '}
          <Link
            href={courseParam ? `/register?course=${encodeURIComponent(courseParam)}` : '/register'}
            className="font-bold text-[var(--tp-cta)] hover:underline"
          >
            {locale === 'bn' ? 'অ্যাকাউন্ট খুলুন' : t.auth.createAccount}
          </Link>
        </div>
      </div>

      <Dialog
        open={deviceConflict.open}
        onOpenChange={(open) => setDeviceConflict((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="rounded-3xl border-0 bg-[var(--tp-surface)] shadow-2xl">
          <DialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-[var(--tp-ink)]">
              {t.auth.deviceLimitTitle}
            </DialogTitle>
            <DialogDescription className="text-[var(--tp-ink-muted)]">
              {t.auth.deviceLimitDesc}
            </DialogDescription>
          </DialogHeader>

          <div className="my-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--tp-ink-muted)]">
              {t.auth.activeDevices} ({deviceConflict.devices.length}/{deviceConflict.maxDevices})
            </p>
            {deviceConflict.devices.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-3 rounded-2xl bg-[var(--tp-surface-subtle)] px-3.5 py-2.5 text-sm"
              >
                <Laptop className="h-4 w-4 text-[var(--tp-course-accent)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[var(--tp-ink)]">{d.deviceLabel}</p>
                  <p className="text-xs text-[var(--tp-ink-muted)]">
                    {new Date(d.lastActiveAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setDeviceConflict((prev) => ({ ...prev, open: false }))}
            >
              {t.common.cancel}
            </Button>
            <Button type="button" className="rounded-full" onClick={handleForceSignIn} disabled={forcing}>
              {forcing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t.auth.logoutOthersAndSignIn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
