'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Receipt, RefreshCw, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { BkashIcon } from '@/components/shared/bkash-icon';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  PrintableReceiptModal,
  type ReceiptPayment,
} from '@/components/payments/printable-receipt-modal';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function PaymentsPage() {
  const { t, locale } = useI18n();
  const [payments, setPayments] = useState<ReceiptPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptPayment | null>(null);
  const [recoveringId, setRecoveringId] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [payingCustom, setPayingCustom] = useState(false);

  const loadPayments = useCallback(async () => {
    try {
      const res = await fetch('/api/payments');
      const data = await res.json();
      setPayments(data.payments ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleRecover = async (paymentId: string) => {
    setRecoveringId(paymentId);
    try {
      const res = await fetch(`/api/payments/${paymentId}/recover`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      toast.info(data.result?.message || 'Checked payment status.');
      void loadPayments();
    } finally {
      setRecoveringId(null);
    }
  };

  const handleCustomPay = async () => {
    const amountNum = Number(customAmount);
    if (!amountNum || amountNum < 1 || customNote.trim().length < 2) {
      toast.error('Please enter an amount and description.');
      return;
    }
    setPayingCustom(true);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'custom_payment',
          amount: amountNum,
          customNote: customNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      if (data.bkashURL) {
        window.location.href = data.bkashURL;
      }
    } finally {
      setPayingCustom(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-4 py-2 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {locale === 'bn'
            ? 'যেকোনো পেমেন্টে ক্লিক করে ফরমাল রিসিট ডাউনলোড বা শেয়ার করুন'
            : 'Click any completed payment to download, print, or share your formal receipt'}
        </p>
        <Button variant="outline" size="sm" onClick={() => setCustomOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          {locale === 'bn' ? 'কাস্টম পেমেন্ট' : 'Custom Payment'}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {locale === 'bn' ? 'এখনো কোনো পেমেন্ট রেকর্ড নেই।' : 'No payment records yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--tp-ink)]">
                        {(p as ReceiptPayment & { courseName?: string | null }).courseName ||
                          p.purpose.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </span>
                      {p.studentName && (
                        <span className="text-xs font-medium text-[var(--tp-ink-muted)]">
                          • {p.studentName}
                        </span>
                      )}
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
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{p.receiptNumber}</span> •{' '}
                      {new Date(p.createdAt).toLocaleString()}
                      {p.bkashTrxId ? ` • TrxID: ${p.bkashTrxId}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-extrabold">
                      ৳{Number(p.totalAmount).toLocaleString()}
                    </span>
                    {p.status === 'completed' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedReceipt(p)}
                      >
                        <Receipt className="mr-1.5 h-4 w-4" />
                        {t.dashboard.viewReceipt}
                      </Button>
                    ) : p.status === 'initiated' && p.method === 'bkash' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={recoveringId === p.id}
                        onClick={() => handleRecover(p.id)}
                      >
                        <RefreshCw
                          className={`mr-1.5 h-4 w-4 ${recoveringId === p.id ? 'animate-spin' : ''}`}
                        />
                        Verify
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PrintableReceiptModal
        payment={selectedReceipt}
        open={Boolean(selectedReceipt)}
        onOpenChange={(open) => !open && setSelectedReceipt(null)}
      />

      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{locale === 'bn' ? 'কাস্টম পেমেন্ট' : 'Make Custom Payment'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Amount (BDT)</Label>
              <Input
                type="number"
                min={1}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="e.g. 500"
              />
            </div>
            <div className="space-y-1">
              <Label>Purpose / Note</Label>
              <Input
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. Book / Workshop Fee"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCustomOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              className="bg-[#E2136E] text-white shadow-md shadow-[#E2136E]/25 hover:bg-[#C61060]"
              onClick={handleCustomPay}
              disabled={payingCustom}
            >
              <BkashIcon className="mr-1.5 h-5 w-5" />
              {t.dashboard.payWithBkash}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
