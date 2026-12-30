'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CouponRow {
  id: string;
  code: string;
  scopeType: string;
  offerMessage: string | null;
  description: string | null;
  admissionFeeDiscount: string;
  tuitionFeeDiscount: string;
  firstCycleDiscount: string;
  annualFeeDiscount: string;
  expiresAt: string | null;
  isPublic: boolean;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [formFeedback, setFormFeedback] = useState<FeedbackState | null>(null);
  const [form, setForm] = useState({
    code: '',
    scopeType: 'all',
    offerMessage: '',
    description: '',
    admissionFeeDiscount: '0',
    tuitionFeeDiscount: '0',
    firstCycleDiscount: '0',
    annualFeeDiscount: '0',
    expiresAt: '',
    isPublic: true,
    isActive: true,
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/coupons');
    if (res.ok) {
      const d = await res.json();
      setCoupons(d.coupons ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    if (!form.code.trim()) {
      setFormFeedback({ type: 'error', message: 'Coupon code is required.' });
      return;
    }
    const res = await fetch('/api/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: form.code.trim().toUpperCase(),
        scopeType: form.scopeType,
        offerMessage: form.offerMessage.trim(),
        description: form.description.trim(),
        admissionFeeDiscount: Number(form.admissionFeeDiscount || 0),
        tuitionFeeDiscount: Number(form.tuitionFeeDiscount || 0),
        firstCycleDiscount: Number(form.firstCycleDiscount || 0),
        annualFeeDiscount: Number(form.annualFeeDiscount || 0),
        expiresAt: form.expiresAt || null,
        isPublic: form.isPublic,
        isActive: form.isActive,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setFormFeedback(null);
      void load();
    } else {
      const d = await res.json().catch(() => ({}));
      setFormFeedback({ type: 'error', message: d.error || 'Failed to create coupon.' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this coupon?')) return;
    await fetch(`/api/coupons?id=${id}`, { method: 'DELETE' });
    void load();
  };

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {coupons.map((c) => {
        const isExpired = c.expiresAt ? new Date(c.expiresAt).getTime() < Date.now() : false;
        return (
          <div
            key={c.id}
            className="flex flex-col gap-4 rounded-3xl bg-[var(--tp-coupon-soft)] p-5 shadow-[var(--tp-shadow-card)] ring-1 ring-amber-500/25"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block rounded-lg bg-amber-500/20 px-2.5 py-0.5 font-mono text-sm font-extrabold text-amber-800 dark:text-amber-300">
                  {c.code}
                </span>
                <div className="flex gap-1.5">
                  <Badge variant={isExpired ? 'destructive' : 'live'} className="text-[10px]">
                    {isExpired ? 'Expired' : 'Valid'}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px]">
                    {c.isPublic ? 'Public' : 'Private'}
                  </Badge>
                </div>
              </div>
              <Button size="icon" variant="ghost" onClick={() => handleDelete(c.id)}>
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>

            {c.offerMessage && (
              <p className="text-xs italic text-[var(--tp-ink)]">&ldquo;{c.offerMessage}&rdquo;</p>
            )}

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Admission</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.admissionFeeDiscount)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Tuition</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.tuitionFeeDiscount)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--tp-surface)]/80 p-2">
                <p className="text-[10px] font-bold uppercase text-[var(--tp-ink-muted)]">Annual</p>
                <p className="font-extrabold tabular-nums text-[var(--tp-coupon-accent)]">
                  ৳{Number(c.annualFeeDiscount)}
                </p>
              </div>
            </div>

            <div className="mt-auto flex items-center justify-between border-t border-amber-500/20 pt-2 text-[11px] text-[var(--tp-ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'No Expiry'}
              </span>
              <span className="capitalize">{c.scopeType}</span>
            </div>
          </div>
        );
      })}

      {/* Dashed Create Coupon Card (matches old app) */}
      <button
        type="button"
        onClick={() => {
          setForm({
            code: '',
            scopeType: 'all',
            offerMessage: '',
            description: '',
            admissionFeeDiscount: '0',
            tuitionFeeDiscount: '0',
            firstCycleDiscount: '0',
            annualFeeDiscount: '0',
            expiresAt: '',
            isPublic: true,
            isActive: true,
          });
          setModalOpen(true);
        }}
        className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-amber-400/50 bg-[var(--tp-surface)]/60 p-8 text-center transition-colors hover:border-amber-500 hover:bg-[var(--tp-coupon-soft)]"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)]">
          <Plus className="h-5 w-5" />
        </div>
        <p className="font-extrabold text-[var(--tp-ink)]">Create Coupon</p>
        <p className="text-xs text-[var(--tp-ink-muted)]">Click here to add a new discount</p>
      </button>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle>Create Coupon</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={handleCreate} className="space-y-3">
            <InlineFeedback status={formFeedback} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Coupon Code *</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="NY27"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Scope</Label>
                <CustomSelect
                  size="sm"
                  triggerClassName="h-10 text-sm"
                  value={form.scopeType}
                  onChange={(val) => setForm({ ...form, scopeType: val })}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'course', label: 'Course' },
                    { value: 'membership', label: 'Membership' },
                  ]}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Offer Message (Shown to users)</Label>
              <Input
                value={form.offerMessage}
                onChange={(e) => setForm({ ...form, offerMessage: e.target.value })}
                placeholder="New Year's Offer!"
              />
            </div>
            <div className="space-y-1">
              <Label>Internal Notes</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="rounded-2xl bg-[var(--tp-coupon-soft)] p-3.5 grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Admission Off (৳)</Label>
                <Input type="number" value={form.admissionFeeDiscount} onChange={(e) => setForm({ ...form, admissionFeeDiscount: e.target.value })} className="bg-[var(--tp-surface)]" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tuition Off (৳)</Label>
                <Input type="number" value={form.tuitionFeeDiscount} onChange={(e) => setForm({ ...form, tuitionFeeDiscount: e.target.value })} className="bg-[var(--tp-surface)]" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">First Cycle Add-on (৳)</Label>
                <Input type="number" value={form.firstCycleDiscount} onChange={(e) => setForm({ ...form, firstCycleDiscount: e.target.value })} className="bg-[var(--tp-surface)]" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Annual Fee Off (৳)</Label>
                <Input type="number" value={form.annualFeeDiscount} onChange={(e) => setForm({ ...form, annualFeeDiscount: e.target.value })} className="bg-[var(--tp-surface)]" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <Label className="text-xs">Expires At (Optional)</Label>
                <Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
              </div>
              <label className="flex items-center justify-between text-xs font-semibold pt-4">
                <span>Public Visible</span>
                <Switch checked={form.isPublic} onCheckedChange={(v) => setForm({ ...form, isPublic: v })} />
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" className="rounded-full bg-amber-600 text-white shadow-md shadow-amber-500/25 hover:bg-amber-700 font-bold">
                Save Coupon
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
