'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Laptop, Loader2, LogOut, Save } from 'lucide-react';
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

export default function ProfilePage() {
  const { t } = useI18n();
  const { user, activeDevices, loading, refresh } = useAuth();
  const [revoking, setRevoking] = useState(false);

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: '', district: '', contactEmail: '', facebookProfile: '' },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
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
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || t.common.errorGeneric);
      return;
    }
    toast.success('Profile updated.');
    void refresh();
  };

  const onChangePassword = async (values: ChangePasswordInput) => {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || t.common.errorGeneric);
      return;
    }
    toast.success('Password changed. Other devices have been signed out.');
    passwordForm.reset();
    void refresh();
  };

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      await fetch('/api/sessions/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revokeAllOthers: true }),
      });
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

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{t.nav.profile}</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Account Details</CardTitle>
            <CardDescription>Phone: {user?.phone}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-3.5">
              <div className="space-y-1">
                <Label>{t.auth.fullNameLabel}</Label>
                <Input {...profileForm.register('name')} />
              </div>
              <div className="space-y-1">
                <Label>{t.auth.emailOptionalLabel}</Label>
                <Input type="email" {...profileForm.register('contactEmail')} />
              </div>
              <div className="space-y-1">
                <Label>{t.auth.districtLabel} <span className="text-red-500">*</span></Label>
                <DistrictSelect
                  value={profileForm.watch('district') || ''}
                  onChange={(val) => profileForm.setValue('district', val, { shouldValidate: true })}
                  triggerClassName="h-10 rounded-xl"
                />
                {profileForm.formState.errors.district && (
                  <p className="text-xs text-red-600">{profileForm.formState.errors.district.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>{t.auth.facebookOptionalLabel}</Label>
                <Input placeholder={t.auth.facebookPlaceholder} {...profileForm.register('facebookProfile')} />
                {profileForm.formState.errors.facebookProfile && (
                  <p className="text-xs text-red-600">{profileForm.formState.errors.facebookProfile.message}</p>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Change Password</CardTitle>
            <CardDescription>Changing your password signs out other devices.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label>Current Password</Label>
                  <Link href="/forgot-password" className="text-xs font-semibold text-[var(--tp-cta)] hover:underline">
                    {t.auth.forgotPassword}
                  </Link>
                </div>
                <Input type="password" {...passwordForm.register('currentPassword')} />
              </div>
              <div className="space-y-1">
                <Label>{t.auth.newPasswordLabel}</Label>
                <Input type="password" {...passwordForm.register('newPassword')} />
                {passwordForm.formState.errors.newPassword && (
                  <p className="text-xs text-red-600">{passwordForm.formState.errors.newPassword.message}</p>
                )}
              </div>
              <Button type="submit" variant="secondary" disabled={passwordForm.formState.isSubmitting}>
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
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg">{t.auth.activeDevices}</CardTitle>
            <CardDescription>
              {user?.role === 'user'
                ? `Up to ${user.maxDevices ?? 2} concurrent devices allowed.`
                : 'Unlimited devices allowed for staff accounts.'}
            </CardDescription>
          </div>
          {activeDevices.length > 1 && (
            <Button variant="outline" size="sm" onClick={handleRevokeOthers} disabled={revoking}>
              <LogOut className="mr-1.5 h-4 w-4" /> Sign out others
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {activeDevices.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm"
            >
              <div className="flex items-center gap-3">
                <Laptop className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="font-medium">{d.deviceLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    Active {new Date(d.lastActiveAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {d.isCurrent && <Badge variant="live">This Device</Badge>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
