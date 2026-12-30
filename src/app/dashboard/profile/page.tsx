'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '@/lib/validators/auth';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';
import { DistrictSelect } from '@/components/shared/district-select';
import { cn } from '@/lib/utils';

export default function ProfilePage() {
  const { t } = useI18n();
  const { user, activeDevices, loading, refresh } = useAuth();
  const [revoking, setRevoking] = useState(false);

  const [profileStatus, setProfileStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    mode: 'onTouched',
    defaultValues: { name: '', district: '', contactEmail: '', facebookProfile: '' },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.name,
        district: user.district || '',
        contactEmail: user.contactEmail || '',
        facebookProfile: user.facebookProfile || '',
        preferredLang: user.preferredLang,
      });
    }
  }, [user, profileForm]);

  const onSaveProfile = async (values: UpdateProfileInput) => {
    setProfileStatus(null);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileStatus({
          type: 'error',
          message: data.error || t.common.errorGeneric,
        });
        return;
      }
      setProfileStatus({ type: 'success', message: 'Profile updated successfully.' });
      void refresh();
    } catch {
      setProfileStatus({ type: 'error', message: t.common.networkError });
    }
  };

  const onChangePassword = async (values: ChangePasswordInput) => {
    setPasswordStatus(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordStatus({
          type: 'error',
          message: data.error || t.common.errorGeneric,
        });
        return;
      }
      setPasswordStatus({
        type: 'success',
        message: 'Password updated. Other devices have been signed out.',
      });
      passwordForm.reset();
      void refresh();
    } catch {
      setPasswordStatus({ type: 'error', message: t.common.networkError });
    }
  };

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      const res = await fetch('/api/sessions/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revokeAllOthers: true }),
      });
      if (!res.ok) {
        toast.error('Could not sign out other devices.');
        return;
      }
      toast.success('Signed out of all other devices.');
      void refresh();
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-8">
        <CardSkeleton />
      </div>
    );
  }

  const pErrors = profileForm.formState.errors;
  const pwErrors = passwordForm.formState.errors;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{t.nav.profile}</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Account Details Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Account Details</CardTitle>
            <CardDescription>Phone: {user?.phone}</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              onSubmit={profileForm.handleSubmit(onSaveProfile)}
              className="space-y-4"
            >
              {profileStatus && (
                <div
                  role={profileStatus.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium',
                    profileStatus.type === 'error'
                      ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  )}
                >
                  {profileStatus.type === 'error' ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{profileStatus.message}</span>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="profile-name">
                  {t.auth.fullNameLabel} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="profile-name"
                  aria-invalid={Boolean(pErrors.name)}
                  className={cn(pErrors.name && 'border-red-500 focus-visible:ring-red-500/30')}
                  {...profileForm.register('name')}
                />
                {pErrors.name && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pErrors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-email">{t.auth.emailOptionalLabel}</Label>
                <Input
                  id="profile-email"
                  type="email"
                  placeholder="name@example.com"
                  aria-invalid={Boolean(pErrors.contactEmail)}
                  className={cn(
                    pErrors.contactEmail && 'border-red-500 focus-visible:ring-red-500/30'
                  )}
                  {...profileForm.register('contactEmail')}
                />
                {pErrors.contactEmail && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pErrors.contactEmail.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-district">
                  {t.auth.districtLabel} <span className="text-red-500">*</span>
                </Label>
                <DistrictSelect
                  id="profile-district"
                  value={profileForm.watch('district') || ''}
                  onChange={(val) =>
                    profileForm.setValue('district', val, {
                      shouldValidate: true,
                      shouldTouch: true,
                    })
                  }
                  triggerClassName={cn(
                    'h-10 rounded-xl',
                    pErrors.district && 'ring-2 ring-red-500'
                  )}
                />
                {pErrors.district && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pErrors.district.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-facebook">{t.auth.facebookOptionalLabel}</Label>
                <Input
                  id="profile-facebook"
                  type="url"
                  placeholder={t.auth.facebookPlaceholder}
                  aria-invalid={Boolean(pErrors.facebookProfile)}
                  className={cn(
                    pErrors.facebookProfile && 'border-red-500 focus-visible:ring-red-500/30'
                  )}
                  {...profileForm.register('facebookProfile')}
                />
                {pErrors.facebookProfile && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pErrors.facebookProfile.message}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                {profileForm.formState.isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {t.common.save}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Change Password</CardTitle>
            <CardDescription>Changing your password signs out other devices.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              onSubmit={passwordForm.handleSubmit(onChangePassword)}
              className="space-y-4"
            >
              {passwordStatus && (
                <div
                  role={passwordStatus.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium',
                    passwordStatus.type === 'error'
                      ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  )}
                >
                  {passwordStatus.type === 'error' ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{passwordStatus.message}</span>
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="current-password">
                    Current Password <span className="text-red-500">*</span>
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[var(--tp-cta)] hover:underline"
                  >
                    {t.auth.forgotPassword}
                  </Link>
                </div>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(pwErrors.currentPassword)}
                  className={cn(
                    pwErrors.currentPassword && 'border-red-500 focus-visible:ring-red-500/30'
                  )}
                  {...passwordForm.register('currentPassword')}
                />
                {pwErrors.currentPassword && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pwErrors.currentPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="new-password">
                  {t.auth.newPasswordLabel} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(pwErrors.newPassword)}
                  className={cn(
                    pwErrors.newPassword && 'border-red-500 focus-visible:ring-red-500/30'
                  )}
                  {...passwordForm.register('newPassword')}
                />
                {pwErrors.newPassword && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {pwErrors.newPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="secondary"
                disabled={passwordForm.formState.isSubmitting}
              >
                {passwordForm.formState.isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="mr-2 h-4 w-4" />
                )}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Active Devices */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">{t.auth.activeDevices}</CardTitle>
            <CardDescription>
              {user?.role === 'user'
                ? `Up to ${user.maxDevices ?? 2} concurrent devices allowed.`
                : 'Unlimited devices allowed for staff accounts.'}
            </CardDescription>
          </div>
          {activeDevices.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              onClick={handleRevokeOthers}
              disabled={revoking}
            >
              <LogOut className="mr-1.5 h-4 w-4" /> Sign out others
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2.5">
          {activeDevices.map((d) => (
            <div
              key={d.id}
              className="flex items-start gap-3 rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3 text-sm sm:items-center"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-surface)] text-[var(--tp-ink-muted)] shadow-sm sm:mt-0">
                <Laptop className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[var(--tp-ink)]">{d.deviceLabel}</p>
                  {d.isCurrent && (
                    <Badge
                      variant="live"
                      className="shrink-0 whitespace-nowrap border-0 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      This Device
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[var(--tp-ink-muted)]">
                  Active {new Date(d.lastActiveAt).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
