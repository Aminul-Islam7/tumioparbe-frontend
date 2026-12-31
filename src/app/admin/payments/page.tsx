'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  Plus,
  Receipt,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  PrintableReceiptModal,
  type ReceiptPayment,
} from '@/components/payments/printable-receipt-modal';
import { cn } from '@/lib/utils';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<ReceiptPayment[]>([]);
  const [reconciling, setReconciling] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState<ReceiptPayment | null>(null);
  const [detailTarget, setDetailTarget] = useState<ReceiptPayment | null>(null);
  const [recoveringId, setRecoveringId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [manualOpen, setManualOpen] = useState(false);
  const [payerName, setPayerName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'manual_cash' | 'manual_bkash' | 'manual_bank'>('manual_cash');
  const [note, setNote] = useState('');
  const [manualFeedback, setManualFeedback] = useState<FeedbackState | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/payments?all=true');
    const data = await res.json();
    setPayments(data.payments ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReconcileStale = async () => {
    setReconciling(true);
    try {
      const res = await fetch('/api/payments/reconcile-stale', { method: 'POST' });
      const data = await res.json();
      toast.info(`Checked ${data.checked ?? 0} stale payment(s), recovered ${data.recovered ?? 0}.`);
      void load();
    } finally {
      setReconciling(false);
    }
  };

  const handleRecoverOne = async (id: string) => {
    setRecoveringId(id);
    try {
      const res = await fetch(`/api/payments/${id}/recover`, { method: 'POST' });
      const data = await res.json();
      toast.info(data.result?.message || 'Checked payment status with bKash.');
      void load();
      setDetailTarget(null);
    } finally {
      setRecoveringId(null);
    }
  };

  const handleRecordManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualFeedback(null);
    if (!payerName.trim() || !payerPhone.trim() || !amount) {
      setManualFeedback({ type: 'error', message: 'Name, phone, and amount are required.' });
      return;
    }
    const res = await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payerName,
        payerPhone,
        purpose: 'custom_payment',
        method,
        amount: Number(amount),
        customNote: note,
      }),
    });
    if (res.ok) {
      setManualOpen(false);
      setManualFeedback(null);
      setPayerName('');
      setPayerPhone('');
      setAmount('');
      setNote('');
      void load();
    } else {
      const d = await res.json().catch(() => ({}));
      setManualFeedback({ type: 'error', message: d.error || 'Could not record payment.' });
    }
  };

  const filtered = payments.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (q.trim()) {
      const hay = `${p.receiptNumber} ${p.payerName} ${p.payerPhone} ${p.bkashTrxId || ''}`.toLowerCase();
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
            placeholder="Search by receipt #, trx ID, payer, phone..."
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>

        <div className="flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] p-1">
          {['all', 'completed', 'initiated', 'failed'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold capitalize',
                statusFilter === s ? 'bg-[var(--tp-live-accent)] text-white' : 'text-[var(--tp-ink-muted)]'
              )}
            >
              {s}
            </button>
          ))}
        </div>

        <Button variant="outline" size="sm" className="rounded-full" onClick={handleReconcileStale} disabled={reconciling}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${reconciling ? 'animate-spin' : ''}`} />
          Reconcile Stale
        </Button>

        <Button size="sm" className="rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-500/25 hover:bg-emerald-700 font-bold" onClick={() => setManualOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Record Manual
        </Button>
      </div>

      {/* Payments Table */}
      <div className="tp-surface-card overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)]">
                <th className="px-5 py-3.5">Transaction</th>
                <th className="px-5 py-3.5">Payer / Purpose</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
              {filtered.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setDetailTarget(p)}
                  className="cursor-pointer hover:bg-[var(--tp-surface-subtle)]/60"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-mono text-xs font-bold text-[var(--tp-ink)]">{p.receiptNumber}</p>
                    <p className="text-[11px] text-[var(--tp-ink-muted)] capitalize">{p.method.replace('_', ' ')}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[var(--tp-ink)]">{p.payerName}</p>
                    <p className="text-xs text-[var(--tp-ink-muted)]">{p.payerPhone} • {p.purpose.replace('_', ' ')}</p>
                  </td>
                  <td className="px-5 py-3.5 font-mono font-extrabold tabular-nums">
                    ৳{Number(p.totalAmount).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge
                      className="capitalize"
                      variant={
                        p.status === 'completed'
                          ? 'success'
                          : p.status === 'initiated'
                            ? 'warning'
                            : 'destructive'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[var(--tp-ink-muted)] whitespace-nowrap">
                    {new Date(p.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Details & Recovery Modal (matches old app) */}
      <Dialog open={Boolean(detailTarget)} onOpenChange={(o) => !o && setDetailTarget(null)}>
        {detailTarget && (
          <DialogContent className="sm:max-w-md rounded-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-600" /> Payment Details
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[var(--tp-ink-muted)]">Receipt #</p>
                  <p className="font-mono font-bold text-[var(--tp-ink)]">{detailTarget.receiptNumber}</p>
                </div>
                <div>
                  <p className="text-[var(--tp-ink-muted)]">TrxID</p>
                  <p className="font-mono font-bold text-[var(--tp-ink)]">{detailTarget.bkashTrxId || '—'}</p>
                </div>
                <div>
                  <p className="text-[var(--tp-ink-muted)]">Amount</p>
                  <p className="text-base font-extrabold tabular-nums">৳{Number(detailTarget.totalAmount).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[var(--tp-ink-muted)]">Status</p>
                  <Badge
                    className="capitalize"
                    variant={
                      detailTarget.status === 'completed'
                        ? 'success'
                        : detailTarget.status === 'initiated'
                          ? 'warning'
                          : 'destructive'
                    }
                  >
                    {detailTarget.status}
                  </Badge>
                </div>
              </div>

              {detailTarget.method === 'bkash' && (
                <div className="rounded-2xl bg-emerald-500/10 p-4 space-y-2.5">
                  <p className="text-xs font-medium text-[var(--tp-ink)]">
                    Verify this payment directly with bKash and recover fulfillment if completed.
                  </p>
                  <Button
                    className="w-full rounded-full bg-emerald-600 text-white hover:bg-emerald-700 font-bold"
                    disabled={recoveringId === detailTarget.id}
                    onClick={() => handleRecoverOne(detailTarget.id)}
                  >
                    <RefreshCw className={`mr-1.5 h-4 w-4 ${recoveringId === detailTarget.id ? 'animate-spin' : ''}`} />
                    Query bKash & Recover
                  </Button>
                </div>
              )}
            </div>
            <DialogFooter>
              {detailTarget.status === 'completed' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setReceiptTarget(detailTarget);
                    setDetailTarget(null);
                  }}
                >
                  <Receipt className="mr-1.5 h-4 w-4" /> View Receipt
                </Button>
              )}
              <Button onClick={() => setDetailTarget(null)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Manual Payment Modal */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Record Manual Payment</DialogTitle>
          </DialogHeader>
          <form noValidate onSubmit={handleRecordManual} className="space-y-3">
            <InlineFeedback status={manualFeedback} />
            <div className="space-y-1">
              <Label>Payer Name *</Label>
              <Input value={payerName} onChange={(e) => setPayerName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Phone *</Label>
                <Input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} placeholder="01XXXXXXXXX" required />
              </div>
              <div className="space-y-1">
                <Label>Amount (৳) *</Label>
                <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Method</Label>
              <CustomSelect
                size="sm"
                triggerClassName="h-10 text-sm"
                value={method}
                onChange={(val) => setMethod(val as typeof method)}
                options={[
                  { value: 'manual_cash', label: 'Cash' },
                  { value: 'manual_bkash', label: 'Manual bKash' },
                  { value: 'manual_bank', label: 'Bank Transfer' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label>Note (Optional)</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason / details" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>Cancel</Button>
              <Button type="submit" className="rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-500/25 hover:bg-emerald-700 font-bold">
                Record Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PrintableReceiptModal
        payment={receiptTarget}
        open={Boolean(receiptTarget)}
        onOpenChange={(o) => !o && setReceiptTarget(null)}
      />
    </div>
  );
}
