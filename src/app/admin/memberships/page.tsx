'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Crown, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';

interface PlanRow {
  id: string;
  slug: string;
  name: string;
  fee: string;
  allowanceDays: number;
  isActive: boolean;
}

interface SubRow {
  id: string;
  userName: string;
  userPhone: string;
  accessEndsAt: string;
  isActive: boolean;
}

export default function AdminMembershipsPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [form, setForm] = useState({
    slug: '',
    name: '',
    nameBn: '',
    description: '',
    fee: '500',
    allowanceDays: '30',
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/memberships');
    if (res.ok) {
      const d = await res.json();
      setPlans(d.plans ?? []);
      setSubs(d.subscriptions ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.slug.trim() || !form.name.trim()) {
      setFeedback({ type: 'error', message: 'Slug and plan name are required.' });
      return;
    }
    const res = await fetch('/api/admin/memberships', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        fee: Number(form.fee),
        allowanceDays: Number(form.allowanceDays),
      }),
    });
    if (res.ok) {
      setFeedback({ type: 'success', message: 'Membership plan created.' });
      setForm({ slug: '', name: '', nameBn: '', description: '', fee: '500', allowanceDays: '30' });
      void load();
    } else {
      const d = await res.json().catch(() => ({}));
      setFeedback({ type: 'error', message: d.error || 'Could not create plan.' });
    }
  };

  const toggleActive = async (plan: PlanRow, isActive: boolean) => {
    await fetch('/api/admin/memberships', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: plan.id, isActive }),
    });
    void load();
  };

  return (
    <div className="space-y-6">
      <div className="tp-surface-card rounded-3xl p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--tp-ink)]">
          <Crown className="h-5 w-5 text-[var(--tp-membership-accent)]" /> Create Non-Course Membership Plan
        </h2>
        <form noValidate onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <InlineFeedback status={feedback} />
          </div>
          <div className="space-y-1">
            <Label>Slug *</Label>
            <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="performance-group" required />
          </div>
          <div className="space-y-1">
            <Label>Name *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Performance Group Premium" required />
          </div>
          <div className="space-y-1">
            <Label>Fee (৳)</Label>
            <Input type="number" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} required />
          </div>
          <div className="space-y-1">
            <Label>Allowance Days</Label>
            <Input type="number" value={form.allowanceDays} onChange={(e) => setForm({ ...form, allowanceDays: e.target.value })} required />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Description</Label>
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" className="rounded-full font-bold">
              <Plus className="mr-1.5 h-4 w-4" /> Create Plan
            </Button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {plans.map((p) => (
          <div key={p.id} className="tp-surface-card rounded-3xl p-5 flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-[var(--tp-ink)]">{p.name}</p>
              <p className="text-xs text-[var(--tp-ink-muted)]">
                ৳{Number(p.fee).toLocaleString()} / {p.allowanceDays}d • {p.slug}
              </p>
            </div>
            <Switch checked={p.isActive} onCheckedChange={(v) => toggleActive(p, v)} />
          </div>
        ))}
      </div>

      {subs.length > 0 && (
        <div className="tp-surface-card rounded-3xl p-6 space-y-3">
          <h3 className="text-base font-extrabold text-[var(--tp-ink)]">Active Subscribers ({subs.length})</h3>
          {subs.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl bg-[var(--tp-surface-subtle)] px-4 py-2 text-xs">
              <span><strong>{s.userName}</strong> ({s.userPhone})</span>
              <Badge variant={s.isActive ? 'live' : 'secondary'}>
                Ends {new Date(s.accessEndsAt).toLocaleDateString()}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
