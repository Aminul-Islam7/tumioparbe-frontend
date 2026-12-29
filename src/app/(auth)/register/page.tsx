'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, ShieldCheck, UserPlus, Users, GraduationCap } from 'lucide-react';
import { toast } from 'sonner';
import { registerSchema, type RegisterInput } from '@/lib/validators/auth';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function RegisterFormInner() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseParam = searchParams.get('course');

  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      accountType: 'parent',
      preferredLang: locale,
      phone: '',
      otpCode: '',
      name: '',
      password: '',
      confirmPassword: '',
      contactEmail: '',
      studentName: '',
      studentGrade: '',
    },
  });

  const accountType = watch('accountType');
  const phoneValue = watch('phone');

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    setServerError(null);
    if (!phoneValue || phoneValue.replace(/\D/g, '').length < 10) {
      setServerError('Please enter a valid 11-digit Bangladeshi phone number first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch('/api/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneValue, purpose: 'register' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || t.common.errorGeneric);
        return;
      }
      setOtpSent(true);
      setCooldown(60);
      if (data.devOtp) setDevOtpHint(data.devOtp);
      toast.success(t.auth.otpSentHint);
    } catch {
      setServerError(t.common.networkError);
    } finally {
      setSendingOtp(false);
    }
  };

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...values, preferredLang: locale }),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || t.common.errorGeneric);
      return;
    }
    toast.success(t.dashboard.welcome);
    if (courseParam) {
      router.push(`/dashboard/enroll?course=${encodeURIComponent(courseParam)}`);
    } else {
      router.push('/dashboard');
    }
    router.refresh();
  };

  return (
    <div className="container mx-auto flex min-h-[calc(100vh-5rem)] max-w-lg items-center justify-center px-4 py-10">
      <Card className="w-full shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-extrabold tracking-tight">{t.auth.registerTitle}</CardTitle>
          <CardDescription>{t.auth.registerSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                {serverError}
              </div>
            )}

            {/* Account Type Selector */}
            <div className="space-y-2">
              <Label>{t.auth.accountTypeLabel}</Label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setValue('accountType', 'parent')}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all',
                    accountType === 'parent'
                      ? 'border-primary bg-primary/10 ring-1 ring-primary'
                      : 'border-border hover:bg-muted/50'
                  )}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Users className="h-4 w-4 text-primary" />
                    {t.auth.accountTypeParent}
                  </div>
                  <span className="text-xs text-muted-foreground">{t.auth.accountTypeParentDesc}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setValue('accountType', 'self')}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all',
                    accountType === 'self'
                      ? 'border-primary bg-primary/10 ring-1 ring-primary'
                      : 'border-border hover:bg-muted/50'
                  )}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    {t.auth.accountTypeSelf}
                  </div>
                  <span className="text-xs text-muted-foreground">{t.auth.accountTypeSelfDesc}</span>
                </button>
              </div>
            </div>

            {/* Phone + OTP */}
            <div className="space-y-1.5">
              <Label htmlFor="phone">{t.auth.phoneLabel}</Label>
              <div className="flex gap-2">
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  placeholder={t.auth.phonePlaceholder}
                  {...register('phone')}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleRequestOtp}
                  disabled={sendingOtp || cooldown > 0}
                  className="shrink-0"
                >
                  {sendingOtp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : cooldown > 0 ? (
                    `${cooldown}s`
                  ) : otpSent ? (
                    t.auth.resendOtp
                  ) : (
                    t.auth.sendOtp
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t.auth.phoneWhatsappHint}</p>
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>

            {otpSent && (
              <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.auth.otpSentHint}
                </div>
                {devOtpHint && (
                  <p className="text-xs font-mono text-muted-foreground">Dev OTP: {devOtpHint}</p>
                )}
                <Label htmlFor="otpCode">{t.auth.otpLabel}</Label>
                <Input
                  id="otpCode"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  {...register('otpCode')}
                />
                {errors.otpCode && (
                  <p className="text-xs text-destructive">{errors.otpCode.message}</p>
                )}
              </div>
            )}

            {/* Full Name */}
            <div className="space-y-1.5">
              <Label htmlFor="name">{t.auth.fullNameLabel}</Label>
              <Input id="name" placeholder="e.g. Ayesha Rahman" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            {/* First child name when Parent */}
            {accountType === 'parent' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="studentName">{t.auth.studentNameLabel}</Label>
                  <Input id="studentName" placeholder="e.g. Aryan" {...register('studentName')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="studentGrade">{t.auth.studentGradeLabel}</Label>
                  <Input id="studentGrade" placeholder="e.g. Class 4" {...register('studentGrade')} />
                </div>
              </div>
            )}

            {/* Optional Email */}
            <div className="space-y-1.5">
              <Label htmlFor="contactEmail">{t.auth.emailOptionalLabel}</Label>
              <Input
                id="contactEmail"
                type="email"
                placeholder="name@example.com"
                {...register('contactEmail')}
              />
              <p className="text-xs text-muted-foreground">{t.auth.emailHint}</p>
              {errors.contactEmail && (
                <p className="text-xs text-destructive">{errors.contactEmail.message}</p>
              )}
            </div>

            {/* Passwords */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="password">{t.auth.passwordLabel}</Label>
                <Input id="password" type="password" {...register('password')} />
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">{t.auth.confirmPasswordLabel}</Label>
                <Input id="confirmPassword" type="password" {...register('confirmPassword')} />
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || !otpSent}>
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : otpSent ? (
                <UserPlus className="mr-2 h-4 w-4" />
              ) : (
                <ShieldCheck className="mr-2 h-4 w-4" />
              )}
              {t.auth.createAccount}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t.auth.alreadyHaveAccount}{' '}
            <Link
              href={courseParam ? `/login?course=${encodeURIComponent(courseParam)}` : '/login'}
              className="font-semibold text-primary hover:underline"
            >
              {t.auth.signIn}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <RegisterFormInner />
    </Suspense>
  );
}
