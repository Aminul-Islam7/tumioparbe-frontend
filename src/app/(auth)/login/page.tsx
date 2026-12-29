'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Laptop, Loader2, LogIn, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { loginSchema, type LoginInput } from '@/lib/validators/auth';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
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
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '', forceLogoutOthers: false },
  });

  const redirectAfterLogin = (role: string) => {
    if (courseParam) {
      router.push(`/dashboard/enroll?course=${encodeURIComponent(courseParam)}`);
    } else if (nextParam && nextParam.startsWith('/')) {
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

    toast.success(t.dashboard.welcome);
    redirectAfterLogin(data.user?.role || 'user');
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
    <div className="container mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center justify-center px-4 py-10">
      <Card className="w-full shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-extrabold tracking-tight">{t.auth.loginTitle}</CardTitle>
          <CardDescription>{t.auth.loginSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((v) => submitLogin(v, false))} className="space-y-4">
            {serverError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="phone">{t.auth.phoneLabel}</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t.auth.phonePlaceholder}
                {...register('phone')}
              />
              {errors.phone && (
                <p className="text-xs text-destructive">{errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t.auth.passwordLabel}</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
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
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="mr-2 h-4 w-4" />
              )}
              {t.auth.signIn}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t.auth.dontHaveAccount}{' '}
            <Link
              href={courseParam ? `/register?course=${encodeURIComponent(courseParam)}` : '/register'}
              className="font-semibold text-primary hover:underline"
            >
              {t.auth.createAccount}
            </Link>
          </p>
        </CardContent>
      </Card>

      <Dialog
        open={deviceConflict.open}
        onOpenChange={(open) => setDeviceConflict((prev) => ({ ...prev, open }))}
      >
        <DialogContent>
          <DialogHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <DialogTitle>{t.auth.deviceLimitTitle}</DialogTitle>
            <DialogDescription>{t.auth.deviceLimitDesc}</DialogDescription>
          </DialogHeader>

          <div className="my-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t.auth.activeDevices} ({deviceConflict.devices.length}/{deviceConflict.maxDevices})
            </p>
            {deviceConflict.devices.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm"
              >
                <Laptop className="h-4 w-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{d.deviceLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(d.lastActiveAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeviceConflict((prev) => ({ ...prev, open: false }))}
            >
              {t.common.cancel}
            </Button>
            <Button type="button" onClick={handleForceSignIn} disabled={forcing}>
              {forcing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t.auth.logoutOthersAndSignIn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
