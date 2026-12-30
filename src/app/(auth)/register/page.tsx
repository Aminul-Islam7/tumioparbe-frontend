'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { registerSchema, type RegisterInput } from '@/lib/validators/auth';
import { sanitizeNextPath } from '@/lib/security';
import { useI18n } from '@/i18n/provider';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DistrictSelect } from '@/components/shared/district-select';
import { cn } from '@/lib/utils';

type Step = 1 | 2 | 3;

function RegisterFormInner() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseParam = searchParams.get('course');
  const nextParam = sanitizeNextPath(searchParams.get('next'));

  const [step, setStep] = useState<Step>(1);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
      district: '',
      contactEmail: '',
      facebookProfile: '',
      studentName: '',
      studentGrade: '',
    },
  });

  const accountType = watch('accountType');
  const phoneValue = watch('phone');
  const otpValue = watch('otpCode');

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    setServerError(null);
    const digits = (phoneValue || '').replace(/\D/g, '');
    if (digits.length < 10) {
      setServerError(
        locale === 'bn'
          ? 'অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid 11-digit Bangladeshi phone number.'
      );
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
      setCooldown(60);
      if (data.devOtp) {
        setDevOtpHint(String(data.devOtp));
      } else {
        setDevOtpHint(null);
      }
      setStep(2);
      toast.success(
        locale === 'bn'
          ? 'আপনার ফোনে ভেরিফিকেশন কোড পাঠানো হয়েছে!'
          : 'OTP sent! Please check your phone for the verification code.'
      );
    } catch {
      setServerError(t.common.networkError);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setServerError(null);
    const code = (otpValue || '').trim();
    if (!/^\d{6}$/.test(code)) {
      setServerError(
        locale === 'bn'
          ? 'অনুগ্রহ করে ৬ ডিজিটের ভেরিফিকেশন কোডটি লিখুন।'
          : 'Please enter the 6-digit verification code.'
      );
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneValue, code, purpose: 'register' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || t.common.errorGeneric);
        return;
      }
      setStep(3);
    } catch {
      setServerError(t.common.networkError);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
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
      } else if (nextParam) {
        router.push(nextParam);
      } else {
        router.push('/dashboard');
      }
      router.refresh();
    } catch {
      setServerError(t.common.networkError);
    }
  };

  const steps = [
    { num: 1 as Step, label: locale === 'bn' ? 'ফোন' : 'Phone' },
    { num: 2 as Step, label: locale === 'bn' ? 'ভেরিফাই' : 'Verify' },
    { num: 3 as Step, label: locale === 'bn' ? 'তথ্য' : 'Details' },
  ];

  const headerTitle =
    accountType === 'parent'
      ? locale === 'bn'
        ? 'অভিভাবক অ্যাকাউন্ট খুলুন'
        : 'Create Parent Account'
      : locale === 'bn'
        ? 'শিক্ষার্থী অ্যাকাউন্ট খুলুন'
        : 'Create Learner Account';

  const headerSubtitle =
    accountType === 'parent'
      ? locale === 'bn'
        ? 'একটি অ্যাকাউন্ট থেকেই আপনার সব সন্তানের ক্লাস পরিচালনা করুন'
        : 'One account for all your children'
      : locale === 'bn'
        ? 'নিজের লাইভ ক্লাস ও অডিও অনুশীলন এক জায়গাতেই'
        : 'Your live classes and recitation practice in one place';

  return (
    <div
      className="w-full rounded-3xl bg-[var(--tp-surface)] p-7 sm:p-9"
      style={{ boxShadow: 'var(--tp-shadow-auth), var(--tp-ring-subtle)' }}
    >
      {/* Header */}
      <div className="mb-6 space-y-1 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--tp-ink)] sm:text-[27px]">
          {headerTitle}
        </h1>
        <p className="text-sm text-[var(--tp-ink-muted)]">{headerSubtitle}</p>
      </div>

      {/* 3-Step Visual Stepper */}
      <div className="mb-7 flex items-center justify-between px-2">
        {steps.map((s, idx) => {
          const isCompleted = step > s.num;
          const isCurrent = step === s.num;
          return (
            <React.Fragment key={s.num}>
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-all',
                    isCompleted || isCurrent
                      ? 'bg-[var(--tp-cta)] text-white shadow-[0_6px_16px_-4px_rgba(230,50,124,0.5)]'
                      : 'bg-[var(--tp-surface-subtle)] text-[var(--tp-ink-muted)]'
                  )}
                >
                  {isCompleted ? <Check className="h-4 w-4 stroke-[2.75]" /> : s.num}
                </div>
                <span
                  className={cn(
                    'text-xs font-semibold',
                    isCompleted || isCurrent
                      ? 'text-[var(--tp-ink)]'
                      : 'text-[var(--tp-ink-muted)]'
                  )}
                >
                  {s.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={cn(
                    'mx-2 -mt-5 h-[3px] flex-1 rounded-full transition-colors',
                    step > s.num ? 'bg-[var(--tp-cta)]' : 'bg-[var(--tp-surface-subtle)]'
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
        >
          {serverError}
        </div>
      )}

      {/* STEP 1: Account Type & Phone */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-[var(--tp-ink)]">
              {t.auth.accountTypeLabel}
            </Label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setValue('accountType', 'parent')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-2xl p-3.5 text-left transition-all',
                  accountType === 'parent'
                    ? 'bg-[var(--tp-cta-soft)] ring-2 ring-[var(--tp-cta)]'
                    : 'bg-[var(--tp-surface-subtle)] hover:bg-slate-200/70 dark:hover:bg-slate-800'
                )}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--tp-ink)]">
                  <Users className="h-4 w-4 text-[var(--tp-cta)]" />
                  {t.auth.accountTypeParent}
                </div>
                <span className="text-xs leading-snug text-[var(--tp-ink-muted)]">
                  {t.auth.accountTypeParentDesc}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setValue('accountType', 'self')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-2xl p-3.5 text-left transition-all',
                  accountType === 'self'
                    ? 'bg-[var(--tp-cta-soft)] ring-2 ring-[var(--tp-cta)]'
                    : 'bg-[var(--tp-surface-subtle)] hover:bg-slate-200/70 dark:hover:bg-slate-800'
                )}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--tp-ink)]">
                  <GraduationCap className="h-4 w-4 text-[var(--tp-course-accent)]" />
                  {t.auth.accountTypeSelf}
                </div>
                <span className="text-xs leading-snug text-[var(--tp-ink-muted)]">
                  {t.auth.accountTypeSelfDesc}
                </span>
              </button>
            </div>
          </div>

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
              className="h-12 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 text-[15px] focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('phone')}
            />
            <p className="text-xs text-[var(--tp-ink-muted)]">{t.auth.phoneWhatsappHint}</p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={handleRequestOtp}
            disabled={sendingOtp}
            className="h-12 w-full rounded-full text-[15px] font-bold"
          >
            {sendingOtp ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            {locale === 'bn' ? 'OTP কোড পাঠান' : t.auth.sendOtp}
          </Button>
        </div>
      )}

      {/* STEP 2: Verify 6-Digit OTP */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="text-center space-y-1">
            <p className="text-sm text-[var(--tp-ink-muted)]">
              {locale === 'bn'
                ? 'এই নম্বরে পাঠানো ভেরিফিকেশন কোডটি লিখুন'
                : 'Enter the verification code sent to'}
            </p>
            <div className="flex items-center justify-center gap-2 text-base font-bold">
              <span className="text-[var(--tp-cta)]">{phoneValue}</span>
              <button
                type="button"
                onClick={() => {
                  setServerError(null);
                  setStep(1);
                }}
                className="text-xs font-semibold text-[var(--tp-ink)] hover:underline"
              >
                ({locale === 'bn' ? 'পরিবর্তন' : 'Change'})
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="otpCode" className="text-sm font-semibold text-[var(--tp-ink)]">
              {locale === 'bn' ? 'ভেরিফিকেশন কোড' : 'Verification Code'}
            </Label>
            <Input
              id="otpCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              className="h-12 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 text-center font-mono text-lg tracking-[0.28em] focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('otpCode')}
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-1">
              <p>
                {locale === 'bn'
                  ? 'OTP পাঠানো হয়েছে! অনুগ্রহ করে আপনার ফোনের মেসেজ চেক করুন।'
                  : 'OTP sent! Please check your phone for the verification code.'}
              </p>
              {devOtpHint && (
                <p className="font-mono text-[11px] opacity-80">
                  Dev Mode OTP: <strong className="select-all">{devOtpHint}</strong>
                </p>
              )}
            </div>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={handleVerifyOtp}
            disabled={verifyingOtp}
            className="h-12 w-full rounded-full text-[15px] font-bold"
          >
            {verifyingOtp && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {locale === 'bn' ? 'OTP ভেরিফাই করুন' : 'Verify OTP'}
          </Button>

          <div className="text-center">
            <button
              type="button"
              disabled={cooldown > 0 || sendingOtp}
              onClick={handleRequestOtp}
              className="text-sm font-semibold text-[var(--tp-course-accent)] disabled:opacity-60 hover:underline"
            >
              {cooldown > 0
                ? locale === 'bn'
                  ? `পুনরায় কোড পাঠান (${cooldown}s)`
                  : `Resend Code (${cooldown}s)`
                : locale === 'bn'
                  ? 'পুনরায় কোড পাঠান'
                  : 'Resend Code'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Dynamic Account Details + Password */}
      {step === 3 && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {phoneValue} {locale === 'bn' ? 'ভেরিফাইড' : 'Verified'}
            </span>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {locale === 'bn' ? 'পেছনে' : 'Back'}
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-sm font-semibold text-[var(--tp-ink)]">
              {accountType === 'parent'
                ? locale === 'bn'
                  ? 'অভিভাবকের পূর্ণ নাম'
                  : 'Parent / Guardian Full Name'
                : locale === 'bn'
                  ? 'আপনার পূর্ণ নাম'
                  : 'Your Full Name'}
            </Label>
            <Input
              id="name"
              placeholder={locale === 'bn' ? 'যেমন: আয়েশা রহমান' : 'e.g. Ayesha Rahman'}
              className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.name.message}
              </p>
            )}
          </div>

          {accountType === 'parent' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="studentName" className="text-sm font-semibold text-[var(--tp-ink)]">
                  {t.auth.studentNameLabel}
                </Label>
                <Input
                  id="studentName"
                  placeholder={locale === 'bn' ? 'যেমন: আরিয়ান' : 'e.g. Aryan'}
                  className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                  {...register('studentName')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studentGrade" className="text-sm font-semibold text-[var(--tp-ink)]">
                  {t.auth.studentGradeLabel}
                </Label>
                <Input
                  id="studentGrade"
                  placeholder={locale === 'bn' ? 'যেমন: ৪র্থ শ্রেণি' : 'e.g. Class 4'}
                  className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                  {...register('studentGrade')}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="district" className="text-sm font-semibold text-[var(--tp-ink)]">
              {t.auth.districtLabel} <span className="text-red-500">*</span>
            </Label>
            <DistrictSelect
              id="district"
              required
              value={watch('district') || ''}
              onChange={(val) => setValue('district', val, { shouldValidate: true })}
            />
            {errors.district && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.district.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contactEmail" className="text-sm font-semibold text-[var(--tp-ink)]">
                {t.auth.emailOptionalLabel}
              </Label>
              <Input
                id="contactEmail"
                type="email"
                placeholder="name@example.com"
                className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                {...register('contactEmail')}
              />
              {errors.contactEmail && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.contactEmail.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="facebookProfile" className="text-sm font-semibold text-[var(--tp-ink)]">
                {t.auth.facebookOptionalLabel}
              </Label>
              <Input
                id="facebookProfile"
                type="url"
                placeholder={t.auth.facebookPlaceholder}
                className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent px-4 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                {...register('facebookProfile')}
              />
              {errors.facebookProfile && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.facebookProfile.message}
                </p>
              )}
            </div>
          </div>
          <p className="-mt-2 text-xs text-[var(--tp-ink-muted)]">{t.auth.emailHint}</p>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-sm font-semibold text-[var(--tp-ink)]">
              {t.auth.passwordLabel}
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder={t.auth.passwordPlaceholder}
                className="h-11 rounded-2xl bg-[var(--tp-surface-subtle)] border-transparent pl-4 pr-10 focus-visible:border-[var(--tp-cta)] focus-visible:bg-[var(--tp-surface)]"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--tp-ink-muted)]"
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

          <Button
            type="submit"
            size="lg"
            className="mt-2 h-12 w-full rounded-full text-[15px] font-bold"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="mr-2 h-4 w-4" />
            )}
            {locale === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : t.auth.createAccount}
          </Button>
        </form>
      )}

      {/* Footer Link */}
      <div className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-[var(--tp-ink-muted)] dark:border-slate-800/80">
        {t.auth.alreadyHaveAccount}{' '}
        <Link
          href={courseParam ? `/login?course=${encodeURIComponent(courseParam)}` : '/login'}
          className="font-bold text-[var(--tp-cta)] hover:underline"
        >
          {locale === 'bn' ? 'লগ-ইন করুন' : 'Log in'}
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">...</div>}>
      <RegisterFormInner />
    </Suspense>
  );
}
