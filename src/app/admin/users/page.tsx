'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Search,
  Shield,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminCreateUserSchema, type AdminCreateUserInput } from '@/lib/validators/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { TableSkeleton } from '@/components/ui/skeleton';
import { DistrictSelect } from '@/components/shared/district-select';
import { CustomSelect } from '@/components/ui/custom-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface UserRow {
  id: string;
  name: string;
  phone: string;
  contactEmail: string | null;
  district: string | null;
  facebookProfile: string | null;
  role: 'user' | 'teacher' | 'admin';
  accountType: 'parent' | 'self';
  maxDevices: number | null;
  isActive: boolean;
  childrenCount: number;
  createdAt: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'teacher' | 'admin'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<FeedbackState | null>(null);

  const form = useForm<AdminCreateUserInput>({
    resolver: zodResolver(adminCreateUserSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      phone: '',
      district: '',
      contactEmail: '',
      facebookProfile: '',
      role: 'user',
      accountType: 'parent',
      password: '',
      adminPassword: '',
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) {
        const d = await res.json();
        setUsers(d.users ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onCreate = async (values: AdminCreateUserInput) => {
    setCreateFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateFeedback({ type: 'error', message: data.error || 'Could not create user.' });
        return;
      }
      toast.success('User account created (credentials SMS sent).');
      setCreateOpen(false);
      setCreateFeedback(null);
      form.reset();
      void load();
    } catch {
      setCreateFeedback({ type: 'error', message: 'Network error. Please try again.' });
    }
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (q.trim()) {
      const hay = `${u.name} ${u.phone} ${u.district || ''} ${u.contactEmail || ''}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="tp-surface-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, phone, or district..."
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>

        <div className="flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] p-1">
          {(['all', 'user', 'teacher', 'admin'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors',
                roleFilter === r
                  ? 'bg-[var(--tp-cta)] text-white'
                  : 'text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]'
              )}
            >
              {r === 'user' ? 'Parent/Learner' : r}
            </button>
          ))}
        </div>

        <Button
          onClick={() => {
            setCreateFeedback(null);
            setCreateOpen(true);
          }}
          className="rounded-full font-bold"
        >
          <UserPlus className="mr-1.5 h-4 w-4" /> Add User
        </Button>
      </div>

      {/* Users Table */}
      <div className="tp-surface-card overflow-hidden rounded-3xl">
        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={6} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)] dark:border-slate-800/80">
                  <th className="px-5 py-3.5">User Info</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Facebook</th>
                  <th className="px-5 py-3.5">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
                {filtered.map((u) => (
                  <tr
                    key={u.id}
                    className="transition-colors hover:bg-[var(--tp-surface-subtle)]/60"
                  >
                    <td className="px-5 py-3.5">
                      <Link href={`/admin/users/${u.id}`} className="group block">
                        <p className="font-bold text-[var(--tp-ink)] group-hover:text-[var(--tp-cta)]">
                          {u.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--tp-ink-muted)]">
                          <MapPin className="h-3 w-3" /> {u.district || 'No district'}
                          {u.role === 'user' && u.childrenCount > 0
                            ? ` • ${u.childrenCount} ${u.childrenCount === 1 ? 'child' : 'children'}`
                            : ''}
                        </p>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        className="capitalize"
                        variant={
                          u.role === 'admin'
                            ? 'default'
                            : u.role === 'teacher'
                              ? 'resource'
                              : 'course'
                        }
                      >
                        {u.role === 'admin' && <Shield className="h-3 w-3" />}
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <a
                        href={`tel:${u.phone}`}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <Phone className="h-3 w-3" /> {u.phone}
                      </a>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.facebookProfile ? (
                        <a
                          href={u.facebookProfile}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300"
                        >
                          <ExternalLink className="h-3 w-3" /> View Profile
                        </a>
                      ) : (
                        <span className="text-xs text-[var(--tp-ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--tp-ink-muted)] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(u.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add New User Modal (No OTP — Admin Password Verification) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>No OTP required — direct admin account creation</DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={form.handleSubmit(onCreate)} className="space-y-3.5">
            <div className="space-y-1">
              <Label>Full Name *</Label>
              <Input {...form.register('name')} placeholder="e.g. Rahim Uddin" />
              {form.formState.errors.name && (
                <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>WhatsApp / Phone *</Label>
                <Input {...form.register('phone')} placeholder="01XXXXXXXXX" />
                {form.formState.errors.phone && (
                  <p className="text-xs text-red-600">{form.formState.errors.phone.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label>District *</Label>
                <DistrictSelect
                  value={form.watch('district') || ''}
                  onChange={(val) => form.setValue('district', val, { shouldValidate: true })}
                  triggerClassName="h-10 rounded-xl"
                />
                {form.formState.errors.district && (
                  <p className="text-xs text-red-600">{form.formState.errors.district.message}</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Facebook URL (Optional)</Label>
                <Input {...form.register('facebookProfile')} placeholder="https://facebook.com/..." />
              </div>
              <div className="space-y-1">
                <Label>Email (Optional)</Label>
                <Input type="email" {...form.register('contactEmail')} placeholder="user@example.com" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Role</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.watch('role')}
                  onChange={(val) => form.setValue('role', val as 'user' | 'teacher' | 'admin')}
                  options={[
                    { value: 'user', label: 'Parent / Learner' },
                    { value: 'teacher', label: 'Teacher' },
                    { value: 'admin', label: 'Admin' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label>Account Type</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.watch('accountType')}
                  onChange={(val) => form.setValue('accountType', val as 'parent' | 'self')}
                  options={[
                    { value: 'parent', label: 'Parent (Multiple Children)' },
                    { value: 'self', label: 'Self-Learner' },
                  ]}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>User Password *</Label>
              <Input type="password" {...form.register('password')} placeholder="Min. 6 characters" />
              {form.formState.errors.password && (
                <p className="text-xs text-red-600">{form.formState.errors.password.message}</p>
              )}
            </div>
            <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800/80 space-y-1">
              <Label className="text-xs font-bold uppercase tracking-wide text-[var(--tp-ink-muted)]">
                Admin Verification — Your Current Password *
              </Label>
              <Input
                type="password"
                {...form.register('adminPassword')}
                placeholder="Enter your admin password"
              />
              {form.formState.errors.adminPassword && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.adminPassword.message}
                </p>
              )}
            </div>
            <InlineFeedback status={createFeedback} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting} className="rounded-full font-bold">
                {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
