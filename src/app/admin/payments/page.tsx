'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  PrintableReceiptModal,
  type ReceiptPayment,
} from '@/components/payments/printable-receipt-modal';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<ReceiptPayment[]>([]);
  const [reconciling, setReconciling] = useState(false);
  const [selected, setSelected] = useState<ReceiptPayment | null>(null);

  // Manual payment form
  const [payerName, setPayerName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'manual_cash' | 'manual_bkash' | 'manual_bank'>('manual_cash');
  const [note, setNote] = useState('');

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

  const handleRecordManual = async (e: React.FormEvent) => {
    e.preventDefault();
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
      toast.success('Manual payment recorded.');
      setPayerName('');
      setPayerPhone('');
      setAmount('');
      setNote('');
      void load();
    } else {
      toast.error('Could not record payment.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Payments & bKash Recovery</h1>
        <Button variant="outline" size="sm" onClick={handleReconcileStale} disabled={reconciling}>
          <RefreshCw className={`mr-1.5 h-4 w-4 ${reconciling ? 'animate-spin' : ''}`} />
          Reconcile Stale bKash
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Record Manual Payment</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRecordManual} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <Input value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="Payer Name" required />
            <Input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} placeholder="01XXXXXXXXX" required />
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (৳)" required />
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as 'manual_cash' | 'manual_bkash' | 'manual_bank')}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="manual_cash">Cash</option>
              <option value="manual_bkash">Manual bKash</option>
              <option value="manual_bank">Bank</option>
            </select>
            <Button type="submit">
              <Plus className="mr-1.5 h-4 w-4" /> Record
            </Button>
            <div className="sm:col-span-5">
              <Label className="sr-only">Note</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note / Description (optional)" />
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        {payments.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold">{p.receiptNumber}</span>
                  <Badge variant={p.status === 'completed' ? 'live' : 'warning'}>{p.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {p.payerName} ({p.payerPhone}) • {p.method} • {new Date(p.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold">৳{Number(p.totalAmount).toLocaleString()}</span>
                <Button size="sm" variant="outline" onClick={() => setSelected(p)}>
                  <Receipt className="mr-1 h-3.5 w-3.5" /> Receipt
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <PrintableReceiptModal
        payment={selected}
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}
